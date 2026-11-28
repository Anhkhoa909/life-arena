import * as THREE from 'three';
import { Minion } from './minion.js';

// ========================================================
// ĐỒNG BỘ TRẬN ĐẤU QUA MẠNG (chủ phòng chạy trận thật, khách là "con rối")
// 1v1: ô 'blue' (chủ phòng) / 'red' (khách). 2v2: ô 'b0' 'b1' 'r0' 'r1' (tướng nào do khách
// điều khiển là `remote`, các ô còn lại là chủ phòng hoặc bot chạy trên máy chủ phòng).
//
// CHỦ PHÒNG (HostSync): chạy trận thật như đấu bot. Tướng phe Đỏ nhận thao tác từ máy khách.
//   - 20 lần/giây gửi "ảnh chụp" trạng thái: tướng, lính, trụ, cục máu, tỉ số.
//   - Gửi ngay các sự kiện: tung chiêu / đánh thường / lướt (để khách diễn lại hiệu ứng),
//     đạn trụ & lính, số sát thương, hạ gục, kết thúc trận.
// MÁY KHÁCH (GuestSync): thế giới "con rối" (world.puppet = true) - không tự tính sát thương,
//   khống chế hay di chuyển; vẽ theo ảnh chụp (làm mượt) và diễn lại chiêu để có hiệu ứng.
//   Thao tác của người chơi (di chuyển, chiêu, đánh, lướt) gửi sang chủ phòng.
//
// Không phụ thuộc DOM -> chạy được trong Node để kiểm thử.
// ========================================================

const SNAPSHOT_RATE = 20;   // ảnh chụp mỗi giây
const INPUT_RATE = 30;      // gửi thao tác di chuyển mỗi giây (khi có thay đổi thì gửi ngay)
// Hàng chờ gửi đang ứ quá chừng này byte (mạng chậm không gửi kịp) thì BỎ ảnh chụp lần này.
// Ảnh chụp chỉ cần cái mới nhất; để dồn thì mọi thứ sau nó (kể cả ping, sự kiện) trễ theo - từng đo được ping 40 giây.
const MAX_BACKLOG = 32 * 1024;

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;

// ---------- ĐỊNH DANH ĐƠN VỊ (giống nhau ở 2 máy) ----------
// Tướng: ô của tướng (netSlot: 'b0'...; 1v1 không đặt thì là phe 'blue' / 'red') · Trụ: 'tblue' / 'tred' · Lính: số do chủ phòng cấp
export function netIdOf(u) {
  if (!u) return null;
  if (u.isChampion) return u.netSlot ?? u.team;
  if (u.isStructure) return 't' + u.team;
  return u.netId ?? null;
}

// Trạng thái riêng của từng tướng
function extState(c, opp) {
  if (c.championId === 'tyrant') return { ra: r2(c.radiance), zr: r2(c.zRecastTimer), g: c.isGathering ? 1 : 0 };
  if (c.championId === 'golem') return { run: r2(c.runTimer), sl: r2(c.slapTimer) };
  if (c.championId === 'archer') return { m: c.marksOn(opp) };
  if (c.netExt) return c.netExt(opp); // tướng tự khai báo trạng thái riêng (Ma Quân)
  return null;
}

function applyExt(c, ext, opp) {
  if (!ext) return;
  if (c.championId === 'tyrant') { c.radiance = ext.ra; c.zRecastTimer = ext.zr; c.gathering = !!ext.g; }
  else if (c.championId === 'golem') { c.runTimer = ext.run; c.slapTimer = ext.sl; }
  else if (c.championId === 'archer') c.setMarks(opp, ext.m);
  else c.applyNetExt?.(ext, opp);
}

// Kẻ địch của c trong danh sách tướng (theo thứ tự ô - giống nhau ở 2 máy)
const foesOf = (c, champs) => Object.values(champs).filter(o => o.team !== c.team);

function champState(c, foes) {
  return {
    x: r2(c.position.x), y: r2(c.position.y), z: r2(c.position.z), f: r3(c.facingAngle),
    hp: Math.round(c.health.current), mp: Math.round(c.mana.current),
    dead: c.isDead, rt: r2(c.respawnTimer),
    cd: [r2(c.cdZ), r2(c.cdX), r2(c.cdC)], dc: r2(c.dashCooldown), ac: r2(c.attackCooldown),
    moving: c.isMoving, sprint: c.isSprinting,
    ctl: !c.isDead && (c.status.isControlled || (!!c.carriedBy && c.carriedBy.team !== c.team)),
    st: !c.isDead && c.status.isStunned ? 1 : 0,
    rv: c.revealTimer > 0, slow: c.slowTimer > 0 ? c.slowRatio : 0,
    pz: c.isParalyzed ? 1 : 0,
    g: Math.floor(c.gold ?? 0), it: c.items ?? [],
    // Trạng thái riêng tính theo TỪNG kẻ địch (dấu tên Tiễn Nữ, ấn Ảnh Sát, Huyết Ấn Ma Quân...)
    ex: foes.map(f => extState(c, f))
  };
}

// ========================================================
// CHỦ PHÒNG
// ========================================================
export class HostSync {
  // send(msg): gửi sang máy khách · champs: { ô: tướng } · remote: tướng do máy khách điều khiển (mặc định ô 'red')
  // backlog(): số byte đang chờ gửi trên kênh (không có thì coi như 0)
  constructor({ world, match, spawner, towers, healthPacks, projectiles, champs, send, vfx, backlog = null, remote = null }) {
    Object.assign(this, { world, match, spawner, towers, healthPacks, projectiles, champs, send, vfx, backlog });
    this.skipped = 0; // số ảnh chụp đã bỏ vì mạng ứ (để kiểm thử / theo dõi)
    this.remote = remote ?? champs.red;
    this.events = [];
    this.snapTimer = 0;
    this.nextMinionId = 1;
    this.input = { x: 0, z: 0, h: false, s: false };
    this.enabled = true;

    // Lính mới: cấp số định danh
    const prevSpawn = spawner.onSpawn;
    spawner.onSpawn = (m) => { m.netId = this.nextMinionId++; prevSpawn?.(m); };

    // Đạn trụ / lính: báo máy khách vẽ đạn đuổi mục tiêu
    const spawn = projectiles.spawn.bind(projectiles);
    projectiles.spawn = (opts) => {
      spawn(opts);
      const tg = netIdOf(opts.target);
      if (tg !== null) {
        this.emit({ e: 'pj', fr: [r2(opts.from.x), r2(opts.from.y), r2(opts.from.z)], tg, sp: opts.speed, co: opts.color, sz: opts.size });
      }
    };

    for (const c of Object.values(champs)) this.wrapChampion(c);
  }

  emit(ev) {
    if (this.enabled) this.events.push(ev);
  }

  // Bọc các hành động của tướng: thành công thì báo máy khách diễn lại
  wrapChampion(c) {
    const origin = () => [r2(c.position.x), r2(c.position.z)];
    const castSkill = c.castSkill.bind(c);
    c.castSkill = (key, aim, ...rest) => {
      const pre = { f: r3(c.facingAngle), o: origin(), zr: (c.zRecastTimer ?? 0) > 0, sl: (c.slapTimer ?? 0) > 0, ext: c.netCastState?.() };
      const ok = castSkill(key, aim, ...rest);
      if (ok) {
        this.emit({ e: 'fx', w: netIdOf(c), a: 'cast', k: key, p: aim ? [r2(aim.x), r2(aim.z)] : null, f: pre.f, o: pre.o, v: { zr: pre.zr, sl: pre.sl, ...pre.ext } });
      }
      return ok;
    };
    const punch = c.punch.bind(c);
    c.punch = (...args) => {
      const pre = { f: r3(c.facingAngle), o: origin(), ac: c.attackCooldown };
      const r = punch(...args);
      if (pre.ac <= 0 && c.attackCooldown > 0) this.emit({ e: 'fx', w: netIdOf(c), a: 'punch', f: pre.f, o: pre.o });
      return r;
    };
    // Vạn Thú bị khống chế lúc đang phóng tia hydra: tắt chiêu -> báo khách tắt theo
    if (c.cancelHydra) {
      const cancelHydra = c.cancelHydra.bind(c);
      c.cancelHydra = () => {
        if (c.hydra) this.emit({ e: 'fx', w: netIdOf(c), a: 'hydraCancel', f: r3(c.facingAngle) });
        cancelHydra();
      };
    }
    // Bạo Quân bị khống chế lúc đang nạp Mặt Trời: tia bị huỷ -> báo khách huỷ theo
    if (c.removeSun) {
      const removeSun = c.removeSun.bind(c);
      c.removeSun = () => {
        if (c.sun && !c.sun.fired) this.emit({ e: 'fx', w: netIdOf(c), a: 'sunCancel', f: r3(c.facingAngle) });
        removeSun();
      };
    }
    const dash = c.dash.bind(c);
    c.dash = (...args) => {
      const was = c.isDashing;
      const o = origin();
      const r = dash(...args);
      if (!was && c.isDashing) this.emit({ e: 'fx', w: netIdOf(c), a: 'dash', d: [r3(c.dashDirection.x), r3(c.dashDirection.z)], f: r3(c.facingAngle), o });
      return r;
    };
  }

  // Sự kiện từ thế giới (main.js gọi trong world.onDamage / onDeath / healthPacks.onPickup)
  onDamage(target, amount, kind, source) {
    const tg = netIdOf(target);
    if (tg === null || amount <= 0) return;
    // Chỉ gửi số sát thương liên quan tới người chơi bên khách (đỡ tốn băng thông)
    if (target !== this.remote && source !== this.remote) return;
    this.emit({ e: 'dmg', tg, sr: netIdOf(source), amt: Math.round(amount), k: kind });
  }

  onHeal(champ, amount) {
    if (champ === this.remote) this.emit({ e: 'heal', tg: netIdOf(champ), amt: Math.round(amount) });
  }

  onDeath(unit) {
    if (unit.isChampion || unit.isStructure) this.emit({ e: 'death', id: netIdOf(unit), team: unit.team, ch: !!unit.isChampion });
  }

  onMatchOver(winner) {
    // Gửi kèm tỉ số cuối: sau khi trận kết thúc không còn ảnh chụp nào nữa
    this.emit({ e: 'over', w: winner, de: { ...this.match.deaths }, tm: r2(this.match.time) });
    this.flush();
  }

  // Khách vào lại giữa trận (tải lại trang / rớt mạng): gửi ngay ảnh chụp đầy đủ, xoá thao tác cũ
  resume() {
    this.enabled = true;
    this.events = [];
    this.input = { x: 0, z: 0, h: false, s: false };
    this.remote.setGathering?.(false);
    this.snapTimer = 0;
  }

  // ---------- THAO TÁC TỪ MÁY KHÁCH ----------
  handle(msg) {
    const c = this.remote;
    if (msg.t === 'in') { this.input = msg; return; }
    // Mua / bán đồ: được cả lúc đang chết (mua ở bất cứ đâu, bất cứ lúc nào)
    if (msg.t === 'cmd' && msg.a === 'buy') { c.buyItem(msg.id); return; }
    if (msg.t === 'cmd' && msg.a === 'sell') { c.sellItem(msg.slot); return; }
    if (msg.t !== 'cmd' || c.isDead) return;
    const w = this.world;
    if (msg.a === 'cast') {
      c.castSkill(msg.k, msg.p ? new THREE.Vector3(msg.p[0], 0, msg.p[1]) : null, this.vfx, w, null);
    } else if (msg.a === 'punch') {
      if (!c.canAct) return;
      c.facingAngle = c.currentYaw = msg.f;
      c.punch(this.vfx, w);
    } else if (msg.a === 'dash') {
      c.dash(new THREE.Vector3(msg.d[0], 0, msg.d[1]), this.vfx);
    } else if (msg.a === 'jump') {
      c.jump();
    } else if (msg.a === 'gather') {
      c.setGathering?.(!!msg.on);
    }
  }

  // Mỗi khung hình, trước khi cập nhật tướng: di chuyển tướng phe Đỏ theo thao tác máy khách
  applyRemoteInput(dt) {
    const i = this.input;
    const dir = new THREE.Vector3(i.x || 0, 0, i.z || 0);
    if (dir.lengthSq() > 1e-6) dir.normalize();
    this.remote.applyMovement(dir, !!i.h && dir.lengthSq() > 0, !!i.s, dt);
  }

  snapshot() {
    const ch = {};
    for (const [id, c] of Object.entries(this.champs)) ch[id] = champState(c, foesOf(c, this.champs));
    return {
      t: 's',
      tm: r2(this.match.time),
      de: { ...this.match.deaths },
      wv: this.spawner.waveCount,
      ch,
      tw: this.towers.map(t => [Math.round(t.health.current), netIdOf(t.target)]),
      mn: this.spawner.minions.map(m => [
        m.netId, m.team === 'blue' ? 0 : 1, m.type === 'melee' ? 0 : 1,
        r2(m.position.x), r2(m.position.z), r3(m.facingAngle), Math.round(m.health.current),
        (m.isMoving ? 1 : 0) | (m.lungeTimer > 0.2 ? 2 : 0) | (m.isDead ? 4 : 0) | (!m.isDead && m.status.isStunned ? 8 : 0),
        r2(m.position.y)
      ]),
      hk: (this.healthPacks?.packs || []).map(p => (p.available ? 1 : 0))
    };
  }

  flush() {
    if (this.events.length) {
      this.send({ t: 'ev', l: this.events });
      this.events = [];
    }
  }

  // Mỗi khung hình, sau khi thế giới cập nhật
  update(dt) {
    if (!this.enabled) return;
    this.flush();
    this.snapTimer -= dt;
    if (this.snapTimer <= 0) {
      if ((this.backlog?.() ?? 0) > MAX_BACKLOG) {
        this.skipped++;
        this.snapTimer = 0; // mạng ứ: bỏ lần này, khung hình sau thử lại
        return;
      }
      this.snapTimer = 1 / SNAPSHOT_RATE;
      this.send(this.snapshot());
    }
  }
}

// ========================================================
// MÁY KHÁCH
// ========================================================
export class GuestSync {
  // champs: { ô: tướng } (con rối) · me: tướng của người chơi bên khách
  constructor({ world, scene, champs, me, towers, healthPacks, projectiles, vfx, send, camera = null }) {
    Object.assign(this, { world, scene, champs, me, towers, healthPacks, projectiles, vfx, send, camera });
    world.puppet = true;
    this.minions = new Map();   // netId -> Minion
    this.state = null;          // ảnh chụp mới nhất
    this.inputTimer = 0;
    this.lastInput = null;
    this.pending = {};          // chiêu vừa gửi, chờ chủ phòng xác nhận -> chặn bấm 2 lần
    this.gatherSent = null;
    this.onEvent = null;        // (ev) - số sát thương, hạ gục, kết thúc trận...
    this.onFirstState = null;
    this.bindLocal(me);
  }

  unitById(id) {
    if (id === null || id === undefined) return null;
    if (this.champs[id]) return this.champs[id];
    if (id === 'tblue') return this.towers[0];
    if (id === 'tred') return this.towers[1];
    return this.minions.get(id) || null;
  }

  // ---------- THAO TÁC CỦA NGƯỜI CHƠI BÊN KHÁCH -> gửi chủ phòng ----------
  bindLocal(c) {
    c.netOrig = {
      castSkill: c.castSkill.bind(c),
      punch: c.punch.bind(c),
      dash: c.dash.bind(c),
      jump: c.jump.bind(c),
      canCast: c.canCast.bind(c)
    };
    const now = () => performance.now();
    // Đang diễn lại chiêu chủ phòng đã xác nhận (VD Tát của Hộ Vệ, phi giáo lần 2 của Bạo Quân
    // tự gọi canCast bên trong) -> không được chặn bởi "chờ xác nhận"
    c.canCast = (key) => c.replaying || (!(this.pending[key] > now()) && c.netOrig.canCast(key));
    c.castSkill = (key, aim) => {
      if (!c.canCast(key)) return false;
      this.send({ t: 'cmd', a: 'cast', k: key, p: aim ? [r2(aim.x), r2(aim.z)] : null });
      this.pending[key] = now() + 400;
      return true;
    };
    c.punch = () => {
      if (!c.canAct || c.isParalyzed || c.attackCooldown > 0 || c.isDead) return false;
      this.send({ t: 'cmd', a: 'punch', f: r3(c.facingAngle) });
      c.attackCooldown = c.attackInterval ?? c.kit.M1.interval ?? 0.5; // chặn gửi liên tục; chủ phòng sẽ ghi đè
      return true;
    };
    c.dash = (dir) => {
      if (!c.canAct || c.dashCooldown > 0) return;
      const d = dir && dir.lengthSq() > 0.01 ? dir.clone().normalize() : new THREE.Vector3(Math.sin(c.facingAngle), 0, Math.cos(c.facingAngle));
      this.send({ t: 'cmd', a: 'dash', d: [r3(d.x), r3(d.z)] });
      c.dashCooldown = c.dashCooldownMax;
    };
    c.jump = () => this.send({ t: 'cmd', a: 'jump' });
    // Mua / bán đồ: kiểm tra theo vàng & đồ chủ phòng gửi sang, chủ phòng quyết định
    c.buyItem = (id) => {
      if (c.buyBlock(id)) return false;
      this.send({ t: 'cmd', a: 'buy', id });
      return true;
    };
    c.sellItem = (slot) => {
      if (!c.items[slot]) return false;
      this.send({ t: 'cmd', a: 'sell', slot });
      return true;
    };
    if (c.setGathering) {
      c.setGathering = (on) => {
        on = !!on;
        if (on !== this.gatherSent) {
          this.gatherSent = on;
          this.send({ t: 'cmd', a: 'gather', on });
        }
      };
    }
  }

  // Gửi hướng di chuyển (vector trên mặt đất) - gọi mỗi khung hình
  sendInput(moveDir, has, sprint, dt) {
    this.inputTimer -= dt;
    const cur = { x: r3(moveDir.x), z: r3(moveDir.z), h: !!has, s: !!sprint };
    const l = this.lastInput;
    const changed = !l || l.h !== cur.h || l.s !== cur.s || Math.abs(l.x - cur.x) > 0.05 || Math.abs(l.z - cur.z) > 0.05;
    if (changed || this.inputTimer <= 0) {
      this.inputTimer = 1 / INPUT_RATE;
      this.lastInput = cur;
      this.send({ t: 'in', ...cur });
    }
  }

  // ---------- NHẬN TỪ CHỦ PHÒNG ----------
  handle(msg) {
    if (msg.t === 's') this.applyState(msg);
    else if (msg.t === 'ev') for (const ev of msg.l) this.handleEvent(ev);
  }

  // Lâu rồi chưa nhận ảnh chụp nào (giây) - chủ phòng đứng hình / mạng mất -> giao diện báo cho khách
  stallSeconds(now = performance.now()) {
    return this.lastStateAt ? (now - this.lastStateAt) / 1000 : 0;
  }

  applyState(s) {
    const first = !this.state;
    this.state = s;
    this.lastStateAt = performance.now();
    for (const [id, c] of Object.entries(this.champs)) {
      const st = s.ch[id];
      if (!st) continue;
      c.applyNetState(st);
      foesOf(c, this.champs).forEach((f, i) => applyExt(c, st.ex?.[i], f));
    }
    s.tw.forEach(([hp, tg], i) => this.towers[i]?.applyNetState(hp, this.unitById(tg)));

    // Lính: tạo mới / cập nhật / xoá theo danh sách của chủ phòng
    const seen = new Set();
    for (const [id, tb, ty, x, z, f, hp, fl, y = 0] of s.mn) {
      seen.add(id);
      let m = this.minions.get(id);
      if (!m) {
        m = new Minion(this.scene, tb ? 'red' : 'blue', ty ? 'ranged' : 'melee', new THREE.Vector3(x, 0, z));
        m.netId = id;
        this.world.add(m);
        this.minions.set(id, m);
      }
      m.applyNetState({ x, y, z, f, hp, moving: !!(fl & 1), lunge: !!(fl & 2), dead: !!(fl & 4), stun: !!(fl & 8) });
    }
    for (const [id, m] of this.minions) {
      if (seen.has(id)) continue;
      this.world.remove(m);
      m.dispose();
      this.minions.delete(id);
    }

    (this.healthPacks?.packs || []).forEach((p, i) => {
      const on = !!s.hk[i];
      if (p.available !== on) this.healthPacks.setAvailable(p, on);
    });
    if (first) this.onFirstState?.(s);
  }

  // Diễn lại hành động của tướng để vẽ hiệu ứng (không gây sát thương: world.puppet)
  replay(ev) {
    const c = this.champs[ev.w];
    if (!c) return;
    if (ev.a === 'sunCancel') { c.removeSun?.(); return; }
    if (ev.a === 'hydraCancel') { c.cancelHydra?.(); return; }
    if (c.isDead) return;
    if (ev.o) { c.position.x = ev.o[0]; c.position.z = ev.o[1]; }
    c.facingAngle = c.currentYaw = ev.f;
    const orig = c.netOrig || c;
    const ctl = c.netControlled;
    c.netControlled = false;
    c.replaying = true;
    const cam = c === this.me ? this.camera : null;
    try {
      if (ev.a === 'cast') {
        if ('zRecastTimer' in c) c.zRecastTimer = ev.v?.zr ? Math.max(c.zRecastTimer, 1) : 0;
        if ('slapTimer' in c) c.slapTimer = ev.v?.sl ? Math.max(c.slapTimer, 0.5) : 0;
        c.applyNetCastState?.(ev.v, ev.k); // Ma Quân: X thường hay tốc biến, Z gặm 1 hay 3 lần
        orig.castSkill(ev.k, ev.p ? new THREE.Vector3(ev.p[0], 0, ev.p[1]) : null, this.vfx, this.world, cam);
      } else if (ev.a === 'punch') {
        c.attackCooldown = 0;
        c.isPunching = false;
        c.castPoseTimer = 0;
        orig.punch(this.vfx, this.world);
      } else if (ev.a === 'dash') {
        c.dashCooldown = 0;
        orig.dash(new THREE.Vector3(ev.d[0], 0, ev.d[1]), this.vfx);
      }
    } catch (err) {
      console.warn('Không diễn lại được hành động', ev, err);
    } finally {
      c.replaying = false;
      c.netControlled = ctl;
    }
  }

  handleEvent(ev) {
    if (ev.e === 'fx') {
      this.replay(ev);
      if (ev.w === netIdOf(this.me) && ev.a === 'cast') this.pending[ev.k] = 0;
    } else if (ev.e === 'pj') {
      const target = this.unitById(ev.tg);
      if (target) {
        this.projectiles.spawn({
          from: new THREE.Vector3(ev.fr[0], ev.fr[1], ev.fr[2]), target, damage: 0,
          speed: ev.sp, color: ev.co, size: ev.sz
        });
      }
    } else {
      this.onEvent?.(ev, this);
    }
  }

  // Mỗi khung hình
  update(dt) {
    if (!this.state) return;
    for (const c of Object.values(this.champs)) c.puppetUpdate(dt, this.vfx, this.world);
    for (const m of this.minions.values()) m.puppetUpdate(dt, this.vfx);
    for (const t of this.towers) t.update(dt, this.world, null, this.me);
    this.healthPacks?.update(dt);
    this.projectiles.update(dt);
  }
}
