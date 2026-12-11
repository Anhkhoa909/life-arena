// Kiểm thử đồng bộ chơi qua mạng: chủ phòng + máy khách chạy chung trong Node,
// nối bằng kênh giả (JSON.stringify/parse như mạng thật). Chạy: node test_online.mjs
const noop = () => {};
const param = { setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop };
const mockCtx = {
  createOscillator: () => ({ connect: noop, start: noop, stop: noop, type: '', frequency: param }),
  createGain: () => ({ connect: noop, gain: param }),
  createBiquadFilter: () => ({ connect: noop, type: '', frequency: param, Q: param }),
  createBuffer: () => ({ getChannelData: () => new Float32Array(100) }),
  createBufferSource: () => ({ connect: noop, start: noop, stop: noop }),
  destination: {}, currentTime: 0, sampleRate: 44100, state: 'running', resume: () => Promise.resolve()
};
globalThis.window = { AudioContext: function () { return mockCtx; }, webkitAudioContext: function () { return mockCtx; } };

const THREE = await import('three');
const { RobloxCharacter } = await import('./src/character.js');
const { EraserMage } = await import('./src/mage.js');
const { SunTyrant } = await import('./src/tyrant.js');
const { StoneGolem } = await import('./src/golem.js');
const { WindArcher } = await import('./src/archer.js');
const { BloodVampire } = await import('./src/vampire.js');
const { BeastMage } = await import('./src/beast.js');
const { FlameFist } = await import('./src/flame.js');
const { FrostHealer } = await import('./src/frost.js');
const { MoonShadow } = await import('./src/shadow.js');
const { BlackAxolotl } = await import('./src/axolotl.js');
const { BellPriestess } = await import('./src/bell.js');
const { KirraHunter } = await import('./src/hunter.js');
const { World, Match } = await import('./src/world.js');
const { CrystalTower } = await import('./src/tower.js');
const { MinionSpawner } = await import('./src/minion.js');
const { ProjectileManager } = await import('./src/projectile.js');
const { BotController } = await import('./src/bot.js');
const { HealthPackManager } = await import('./src/healthPack.js');
const { HostSync, GuestSync } = await import('./src/online.js');
const { MAP, MATCH, GOLEM_SKILLS } = await import('./src/skillConfig.js');
const GOLEM_C_DURATION = GOLEM_SKILLS.C.duration;
const { horizontalDistance } = await import('./src/world.js');

let passed = 0, failed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`  ✅ ${name}`); }
  else { failed++; console.log(`  ❌ ${name} ${detail}`); }
}

const IDS = ['brawler', 'mage', 'tyrant', 'golem', 'archer', 'vampire', 'beast', 'flame', 'frost', 'shadow', 'axolotl', 'bell', 'hunter'];
function create(scene, id, opts) {
  if (id === 'mage') return new EraserMage(scene, opts);
  if (id === 'tyrant') return new SunTyrant(scene, opts);
  if (id === 'golem') return new StoneGolem(scene, opts);
  if (id === 'archer') return new WindArcher(scene, opts);
  if (id === 'vampire') return new BloodVampire(scene, opts);
  if (id === 'beast') return new BeastMage(scene, opts);
  if (id === 'flame') return new FlameFist(scene, opts);
  if (id === 'frost') return new FrostHealer(scene, opts);
  if (id === 'shadow') return new MoonShadow(scene, opts);
  if (id === 'axolotl') return new BlackAxolotl(scene, opts);
  if (id === 'bell') return new BellPriestess(scene, opts);
  if (id === 'hunter') return new KirraHunter(scene, opts);
  return new RobloxCharacter(scene, opts);
}

// Dựng 1 bên (chủ phòng hoặc khách): bản đồ logic giống main.js
function side(blueId, redId) {
  const scene = new THREE.Scene();
  const world = new World();
  const match = new Match(MATCH.deathsToLose);
  const projectiles = new ProjectileManager(scene);
  const blue = world.add(create(scene, blueId, { team: 'blue', spawnPoint: new THREE.Vector3(0, 0, MAP.spawnZ) }));
  const red = world.add(create(scene, redId, { team: 'red', spawnPoint: new THREE.Vector3(0, 0, -MAP.spawnZ) }));
  const healthPacks = new HealthPackManager(scene, world);
  const towers = [
    world.add(new CrystalTower(scene, 'blue', new THREE.Vector3(0, 0, MAP.towerZ))),
    world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -MAP.towerZ)))
  ];
  const spawner = new MinionSpawner(scene, world);
  return { scene, world, match, projectiles, blue, red, healthPacks, towers, spawner };
}

// Một trận mạng: chủ phòng (bot phe Xanh) vs khách (kịch bản phe Đỏ)
function playOnline(blueId, redId, seconds, { lagFrames = 2 } = {}) {
  const H = side(blueId, redId);
  const G = side(blueId, redId);
  const toGuest = [], toHost = [];        // hàng đợi (độ trễ = lagFrames khung hình)
  const errors = [];
  const counts = { fx: 0, fxCast: 0, pj: 0, dmg: 0, death: 0, over: 0 };

  const host = new HostSync({
    world: H.world, match: H.match, spawner: H.spawner, towers: H.towers, healthPacks: H.healthPacks,
    projectiles: H.projectiles, champs: { blue: H.blue, red: H.red }, vfx: null,
    send: (m) => toGuest.push({ at: frame + lagFrames, d: JSON.stringify(m) })
  });
  H.world.onDamage = (t, a, k, s) => host.onDamage(t, a, k, s);
  H.world.onDeath = (u) => { if (u.isChampion) H.match.recordChampionDeath(u.team); host.onDeath(u); };

  const guest = new GuestSync({
    world: G.world, scene: G.scene, champs: { blue: G.blue, red: G.red }, me: G.red,
    towers: G.towers, healthPacks: G.healthPacks, projectiles: G.projectiles, vfx: null,
    send: (m) => toHost.push({ at: frame + lagFrames, d: JSON.stringify(m) })
  });
  guest.onEvent = (ev) => { counts[ev.e] = (counts[ev.e] || 0) + 1; };
  const origHandle = guest.handleEvent.bind(guest);
  guest.handleEvent = (ev) => {
    if (ev.e === 'fx') { counts.fx++; if (ev.a === 'cast') counts.fxCast++; }
    if (ev.e === 'pj') counts.pj++;
    origHandle(ev);
  };

  const bot = new BotController(H.blue, H.world, 'hard');
  const me = G.red;
  let frame = 0;
  const dt = 1 / 30;
  let maxPosErr = 0, sumPosErr = 0, nPos = 0, maxHpErr = 0, minionMismatch = 0;
  const casts = { Z: 0, X: 0, C: 0 };

  for (let t = 0; t < seconds; t += dt, frame++) {
    // --- MÁY KHÁCH: người chơi "kịch bản" bằng chính API điều khiển (giống InputManager) ---
    try {
      const opp = G.blue;
      const to = new THREE.Vector3(opp.position.x - me.position.x, 0, opp.position.z - me.position.z);
      const d = to.length();
      const dir = d > 7 ? to.clone().normalize() : new THREE.Vector3();
      guest.sendInput(dir, d > 7, false, dt);
      if (!me.isDead && guest.state) {
        me.faceTowards(opp.position);
        me.punch(null, G.world);
        for (const k of ['Z', 'X', 'C']) {
          if (frame % 23 === 0 && me.canCast(k) && me.castSkill(k, opp.position.clone())) casts[k]++;
        }
        if (frame % 97 === 0) me.dash(to.clone().normalize());
        me.setGathering?.(frame % 300 < 60);
      }
    } catch (e) { errors.push('khách điều khiển: ' + e.stack); }

    // --- CHỦ PHÒNG ---
    try {
      while (toHost.length && toHost[0].at <= frame) host.handle(JSON.parse(toHost.shift().d));
      H.match.time += dt;
      bot.update(dt, null);
      host.applyRemoteInput(dt);
      H.blue.update(dt, null, H.world, null);
      H.red.update(dt, null, H.world, null);
      for (const tw of H.towers) tw.update(dt, H.world, H.projectiles, null);
      H.spawner.update(dt, H.projectiles);
      H.healthPacks.update(dt);
      H.projectiles.update(dt);
      H.world.update(dt);
      H.world.resolveCollisions();
      host.update(dt);
    } catch (e) { errors.push('chủ phòng: ' + e.stack); }

    // --- MÁY KHÁCH nhận & vẽ ---
    try {
      while (toGuest.length && toGuest[0].at <= frame) guest.handle(JSON.parse(toGuest.shift().d));
      guest.update(dt);
      G.world.update(dt);
    } catch (e) { errors.push('khách: ' + e.stack); }

    // --- SO SÁNH 2 BÊN (sau 2s cho ổn định) ---
    if (t > 2 && guest.state) {
      for (const team of ['blue', 'red']) {
        const h = H[team], g = G[team];
        if (h.isDead || g.isDead) continue;
        const e = horizontalDistance(h.position, g.position);
        maxPosErr = Math.max(maxPosErr, e); sumPosErr += e; nPos++;
      }
      const hostMin = H.spawner.minions.length, guestMin = guest.minions.size;
      if (Math.abs(hostMin - guestMin) > 3) minionMismatch++;
    }
  }
  for (const team of ['blue', 'red']) maxHpErr = Math.max(maxHpErr, Math.abs(H[team].health.current - G[team].health.current));
  return { H, G, guest, host, errors, counts, casts, maxPosErr, avgPosErr: sumPosErr / Math.max(1, nPos), maxHpErr, minionMismatch };
}

// Cặp chủ phòng + khách nối trực tiếp (trễ 1 khung hình), tự bước từng khung hình
function link(blueId, redId) {
  const H = side(blueId, redId);
  const G = side(blueId, redId);
  const toGuest = [], toHost = [];
  const host = new HostSync({
    world: H.world, match: H.match, spawner: H.spawner, towers: H.towers, healthPacks: H.healthPacks,
    projectiles: H.projectiles, champs: { blue: H.blue, red: H.red }, vfx: null, send: (m) => toGuest.push(JSON.stringify(m))
  });
  const guest = new GuestSync({
    world: G.world, scene: G.scene, champs: { blue: G.blue, red: G.red }, me: G.red,
    towers: G.towers, healthPacks: G.healthPacks, projectiles: G.projectiles, vfx: null, send: (m) => toHost.push(JSON.stringify(m))
  });
  const dt = 1 / 30;
  const step = (frames = 1) => {
    for (let i = 0; i < frames; i++) {
      while (toHost.length) host.handle(JSON.parse(toHost.shift()));
      host.applyRemoteInput(dt);
      H.blue.update(dt, null, H.world, null);
      H.red.update(dt, null, H.world, null);
      H.projectiles.update(dt);
      H.world.update(dt);
      host.update(dt);
      while (toGuest.length) guest.handle(JSON.parse(toGuest.shift()));
      guest.update(dt);
      G.world.update(dt);
    }
  };
  // Đặt 2 tướng đối diện nhau giữa đường (cả 2 máy)
  const place = (bz, rz) => {
    for (const S of [H, G]) { S.blue.position.set(0, 0, bz); S.red.position.set(0, 0, rz); }
    step(3);
  };
  return { H, G, host, guest, step, place };
}

// Hiệu ứng đang hiện trên một tướng (đếm đồ vật của chiêu)
function visuals(c) {
  return {
    leap: c.isLeaping, stomp: c.isStomping, roar: c.isRoaring,
    orbs: (c.orbs || []).map(o => o.type).join(','), recoil: !!c.recoil?.active,
    spears: c.spears?.length || 0, sanctuary: !!c.sanctuary, sun: !!c.sun,
    run: (c.runTimer || 0) > 0, boulders: c.boulders?.length || 0, shells: c.shells?.length || 0,
    zone: !!c.zone, rains: c.rains?.length || 0, arrows: c.arrows?.length || 0,
    marks: c.totalMarks ?? 0, effects: c.effects?.length || 0,
    frenzy: !!c.inFrenzy, mark: !!c.markTarget,
    eagles: c.eagles?.length || 0, wolves: c.wolves?.length || 0, hydra: !!c.hydra,
    rush: !!c.rush, dragons: c.dragons?.length || 0,
    fields: c.fields?.length || 0, lotuses: c.lotuses?.length || 0, tides: c.tides?.length || 0,
    form: c.form ?? null,
    submerged: !!c.isSubmerged, spin: !!c.xDash || (c.spinTimer || 0) > 0, dragon: !!c.isDragon,
    waves: c.waves?.length || 0, wards: c.wards?.length || 0, hymns: c.hymns?.length || 0,
    sable: c.sable?.state ?? null, hunt: !!c.hunt
  };
}
// Chiêu -> dấu hiệu phải thấy trên con rối phía khách (v: lúc sau, b: ngay trước khi tung)
const EXPECT = {
  brawler: { Z: v => v.leap, X: v => v.stomp, C: v => v.roar },
  mage: { Z: v => v.orbs.includes('shot'), X: v => v.orbs.includes('seeker'), C: v => v.orbs.includes('whiteout') },
  tyrant: { Z: v => v.spears > 0, X: v => v.sanctuary, C: v => v.sun },
  golem: { Z: v => v.run, X: v => v.boulders === 3, C: v => v.shells > 0 },
  // Câu Hồn Tiễn: tên đang cắm biến mất + có hiệu ứng tên bay ngược về
  archer: { Z: v => v.zone, X: (v, b) => b.marks > 0 && v.marks === 0 && v.effects > b.effects, C: v => v.rains > 0 },
  // Ma Quân: Z có khói tốc biến / dấu nanh, X vào Huyết Cuồng, C có Huyết Ấn
  vampire: { Z: (v, b) => v.effects > b.effects, X: v => v.frenzy, C: v => v.mark },
  // Vạn Thú: đại bàng bay, sói chạy, đầu hydra trồi lên
  beast: { Z: v => v.eagles > 0, X: v => v.wolves > 0, C: v => v.hydra },
  // Hỏa Quyền: lao đấm, nổ lửa (hiệu ứng), rồng lửa bay
  flame: { Z: v => v.rush, X: (v, b) => v.effects > b.effects, C: v => v.dragons > 0 },
  // Băng Tâm: vùng băng, hoa sen băng, 2 bức tường sóng
  frost: { Z: v => v.fields > 0, X: v => v.lotuses > 0, C: v => v.tides > 0 },
  // Ảnh Sát: tốc biến + quạt / vòng phi tiêu (hiệu ứng), đổi dạng trăng
  shadow: { Z: (v, b) => v.effects > b.effects, X: (v, b) => v.effects > b.effects, C: (v, b) => v.form !== b.form },
  // Hắc Giông: lặn xuống đất, lao lên xoáy, xoáy Huyết Triều
  axolotl: { Z: v => v.submerged, X: v => v.spin, C: v => v.dragon },
  // Campa: sóng âm, chuông vàng úp xuống, vùng thánh ca
  bell: { Z: v => v.waves > 0, X: v => v.wards > 0, C: v => v.hymns > 0 },
  // Kirra: Sable lao ra, roi quạt (hiệu ứng), vòng săn
  hunter: { Z: v => v.sable === 'lunge' || v.sable === 'bite', X: (v, b) => v.effects > b.effects, C: v => v.hunt }
};
// Bước từng khung hình, đạt nếu thấy dấu hiệu ở bất kỳ khung nào trong `frames` khung
function seen(L, c, test, before, frames = 12) {
  for (let i = 0; i < frames; i++) {
    L.step(1);
    if (test(visuals(c), before)) return true;
  }
  return false;
}

console.log('\n[Mạng] Từng chiêu của từng tướng hiện hiệu ứng bên khách');
for (const id of IDS) {
  // A. Chủ phòng tung (tướng phe Xanh)
  {
    const L = link(id, 'brawler');
    L.place(10, 3);
    const bad = [];
    for (const k of ['Z', 'X', 'C']) {
      const hc = L.H.blue;
      hc.cdZ = hc.cdX = hc.cdC = 0; hc.mana.current = hc.mana.max; hc.castPoseTimer = 0; if ('rage' in hc) hc.rage = 100; // Hắc Giông: C cần đầy nộ
      if (id === 'archer' && k === 'X') {
        // Cần tên cắm trước khi giật
        for (let i = 0; i < 3; i++) { hc.attackCooldown = 0; hc.isPunching = false; hc.faceTowards(L.H.red.position); hc.punch(null, L.H.world); L.step(10); }
        hc.castPoseTimer = 0;
      }
      // Cầu đuổi chỉ dùng trong tầm đánh thường; Z vừa giật lùi 6m nên đưa Pháp Sư lại gần
      if (id === 'mage' && k === 'X') { hc.position.set(0, 0, L.H.red.position.z + 7); L.step(6); }
      const before = visuals(L.G.blue);
      const ok = hc.castSkill(k, L.H.red.position.clone(), null, L.H.world, null);
      if (!ok) bad.push(`${k}: chủ phòng không tung được`);
      else if (!seen(L, L.G.blue, EXPECT[id][k], before)) bad.push(`${k}: khách không thấy (${JSON.stringify(visuals(L.G.blue))})`);
      L.step(60);
    }
    check(`${id}: chủ phòng tung Z/X/C -> khách thấy hiệu ứng`, bad.length === 0, bad.join(' · '));
  }
  // B. Khách tung (tướng phe Đỏ, qua lệnh gửi chủ phòng)
  {
    const L = link('brawler', id);
    L.place(3, -4);
    const bad = [];
    for (const k of ['Z', 'X', 'C']) {
      const hc = L.H.red;
      hc.cdZ = hc.cdX = hc.cdC = 0; hc.mana.current = hc.mana.max; hc.castPoseTimer = 0; if ('rage' in hc) hc.rage = 100; // Hắc Giông: C cần đầy nộ
      L.step(2); // khách nhận hồi chiêu = 0
      if (id === 'archer' && k === 'X') {
        for (let i = 0; i < 3; i++) { L.G.red.faceTowards(L.G.blue.position); L.G.red.attackCooldown = 0; L.G.red.punch(); L.step(12); }
        hc.castPoseTimer = 0; L.step(1);
      }
      if (id === 'mage' && k === 'X') { hc.position.set(0, 0, L.H.blue.position.z - 7); L.step(6); }
      const before = visuals(L.G.red);
      const sent = L.G.red.castSkill(k, L.G.blue.position.clone());
      if (!sent) bad.push(`${k}: khách không gửi được lệnh`);
      else if (!seen(L, L.G.red, EXPECT[id][k], before)) bad.push(`${k}: khách không thấy chiêu của mình (${JSON.stringify(visuals(L.G.red))})`);
      L.step(60);
    }
    check(`${id}: khách tung Z/X/C -> thấy hiệu ứng của mình`, bad.length === 0, bad.join(' · '));
  }
}

console.log('\n[Mạng] Vàng & mua đồ');
{
  const L = link('brawler', 'mage');
  L.place(20, -20);
  L.step(10);
  check('khách thấy vàng của mình theo chủ phòng', Math.abs(L.G.red.gold - L.H.red.gold) <= 3, `(khách ${L.G.red.gold}, chủ ${Math.floor(L.H.red.gold)})`);
  L.H.red.gold = 2000;
  L.step(3);
  const ok = L.G.red.buyItem('armor');
  L.step(6);
  check('khách mua đồ: chủ phòng áp dụng', ok && L.H.red.items.includes('armor') && L.H.red.health.max === L.H.red.baseMaxHp + L.H.red.bonus.hp && L.H.red.bonus.hp > 0, `(đồ chủ phòng: ${L.H.red.items.join()})`);
  check('khách thấy đồ & máu tối đa mới của mình', L.G.red.items.join() === 'armor' && L.G.red.health.max === L.H.red.health.max);
  check('khách thấy vàng đã trừ', Math.abs(L.G.red.gold - L.H.red.gold) <= 3 && L.G.red.gold < 2000 - 600);
  L.G.red.sellItem(0);
  L.step(6);
  check('khách bán đồ: chủ phòng áp dụng, khách thấy', L.H.red.items.length === 0 && L.G.red.items.length === 0);
  // Chủ phòng mua: khách thấy đồ của đối thủ
  L.H.blue.gold = 2000;
  L.H.blue.buyItem('sword');
  L.step(6);
  check('khách thấy đồ của chủ phòng', L.G.blue.items.join() === 'sword');
  check('khách không tự mua được khi thiếu vàng', (L.G.red.gold = 0, !L.G.red.buyItem('tome')));
}


console.log('\n[Mạng] Mạng ứ: bỏ ảnh chụp, không dồn hàng chờ');
{
  const H = side('brawler', 'mage');
  const sent = [];
  let backlog = 0;
  const host = new HostSync({
    world: H.world, match: H.match, spawner: H.spawner, towers: H.towers, healthPacks: H.healthPacks,
    projectiles: H.projectiles, champs: { blue: H.blue, red: H.red }, vfx: null,
    send: (m) => sent.push(m), backlog: () => backlog
  });
  const run = (sec) => { for (let t = 0; t < sec; t += 1 / 60) host.update(1 / 60); };
  run(1);
  const normal = sent.filter(m => m.t === 's').length;
  check('mạng bình thường: 15-20 ảnh chụp mỗi giây', normal >= 14 && normal <= 21, `(${normal})`);
  sent.length = 0;
  backlog = 200 * 1024;
  host.emit({ e: 'fx', w: 'blue', a: 'punch', f: 0, o: [0, 0] });
  run(1);
  check('mạng ứ: không gửi ảnh chụp nào', sent.filter(m => m.t === 's').length === 0 && host.skipped > 0);
  check('mạng ứ: sự kiện (tung chiêu...) vẫn gửi', sent.some(m => m.t === 'ev'));
  backlog = 0;
  sent.length = 0;
  run(0.1);
  check('hết ứ: gửi ảnh chụp lại ngay', sent.some(m => m.t === 's'));
  const size = JSON.stringify(host.snapshot()).length;
  check('ảnh chụp nhỏ (< 4KB)', size < 4096, `(${size} byte)`);
}

console.log('\n[Mạng] Trạng thái phụ');
{
  // Choáng: Đấu Sĩ chủ phòng Gầm Thét -> khách bị choáng, không ra đòn được
  const L = link('brawler', 'mage');
  L.place(5, 0);
  L.H.blue.castSkill('C', null, null, L.H.world, null);
  L.step(3);
  check('khách bị choáng: thấy trạng thái choáng, không điều khiển được', L.G.red.netStunned && !L.G.red.canAct);
  check('khách bị hất tung: thấy bay lên', L.G.red.position.y > 0.5, `(y: ${L.G.red.position.y.toFixed(2)})`);
  L.step(60);
  check('hết choáng thì điều khiển lại được', !L.G.red.netStunned && L.G.red.canAct);
}
{
  // Tê liệt: Vạn Thú chủ phòng tung đại bàng -> khách thấy tê liệt, không dùng chiêu / đánh được nhưng vẫn đi được
  const L = link('beast', 'brawler');
  L.place(8, 0);
  L.H.blue.castSkill('Z', L.H.red.position.clone(), null, L.H.world, null);
  L.step(30);
  const g = L.G.red;
  check('khách bị tê liệt: thấy trạng thái tê liệt', L.H.red.isParalyzed && g.isParalyzed && !!g.paralyzeFx);
  check('khách bị tê liệt: không dùng chiêu, không đánh, vẫn điều khiển di chuyển', !g.canCast('Z') && !g.punch() && g.canAct);
  L.step(80);
  check('hết tê liệt thì dùng chiêu lại được', !g.isParalyzed && !g.paralyzeFx && g.canCast('Z'));
}
{
  // Vạn Thú bị khống chế lúc phóng tia hydra -> khách tắt tia theo
  const L = link('beast', 'brawler');
  L.place(10, 0);
  L.H.blue.castSkill('C', L.H.red.position.clone(), null, L.H.world, null);
  L.step(5);
  const had = !!L.G.blue.hydra;
  L.H.blue.applyStun(1, null);
  L.step(3);
  check('tia hydra bị ngắt bên chủ phòng -> khách cũng tắt', had && !L.G.blue.hydra);
}
{
  // Bạo Quân bị khống chế lúc nạp Mặt Trời -> khách huỷ tia theo
  const L = link('tyrant', 'brawler');
  L.place(10, 5);
  L.H.blue.castSkill('C', L.H.red.position.clone(), null, L.H.world, null);
  L.step(5);
  const had = !!L.G.blue.sun;
  L.H.blue.applyStun(1, null);
  L.step(3);
  check('Mặt Trời bị ngắt bên chủ phòng -> khách cũng huỷ', had && !L.G.blue.sun);
}
{
  // Hoá Đá: vỏ đá bọc cả 2 tướng bên khách và tan đúng lúc
  const L = link('golem', 'archer');
  L.place(5, 1);
  L.H.blue.castSkill('C', null, null, L.H.world, null);
  L.step(3);
  const shells = L.G.blue.shells.length;
  L.step(Math.ceil(30 * (GOLEM_C_DURATION + 0.3)));
  check('Hoá Đá: khách thấy vỏ đá bọc cả 2 tướng', shells === 2, `(vỏ: ${shells})`);
  check('Hoá Đá: vỏ đá tan khi hết thời gian', L.G.blue.shells.length === 0);
}

console.log('\n[Mạng] Sửa lỗi rà soát');
{
  // Lỗi 1: Hộ Vệ của khách Tát được (X lần 2)
  const L = link('brawler', 'golem');
  L.place(0, -5);
  L.H.red.mana.current = L.H.red.mana.max;
  L.G.red.castSkill('X', L.G.blue.position.clone());
  L.step(12);
  const canSlapHost = L.H.red.slapTimer > 0;
  const fxBefore = L.G.red.effects.length;
  L.G.red.castSkill('X', L.G.blue.position.clone()); // Tát
  let swiped = false;
  for (let i = 0; i < 10 && !swiped; i++) { L.step(1); swiped = L.G.red.effects.length > fxBefore; }
  check('Hộ Vệ của khách: Pháo Thạch trúng thì Tát được, khách thấy vệt Tát', canSlapHost && swiped && L.H.red.slapTimer === 0, `(chủ được tát: ${canSlapHost}, khách thấy: ${swiped}, slapTimer chủ: ${L.H.red.slapTimer.toFixed(2)})`);
}
{
  // Lỗi 2: Bạo Quân của khách phi giáo lần 2
  const L = link('brawler', 'tyrant');
  L.place(0, -8);
  L.G.red.castSkill('Z', L.G.blue.position.clone());
  L.step(15);
  const recast = L.H.red.zRecastTimer > 0;
  L.H.blue.position.set(0, 0, 8); L.G.blue.position.set(0, 0, 8); L.step(2);
  let spear = false;
  L.G.red.castSkill('Z', L.G.blue.position.clone());
  for (let i = 0; i < 10 && !spear; i++) { L.step(1); spear = L.G.red.spears.length > 0; }
  check('Bạo Quân của khách: phi giáo lần 2, khách thấy giáo bay', recast && spear, `(được phi lại: ${recast}, khách thấy giáo: ${spear})`);
}
{
  // Ma Quân của khách: X lần 2 trong Huyết Cuồng là tốc biến (không choáng lại), Z gặm 2 lần (Huyết Cuồng), khách thấy hồi máu
  const L = link('brawler', 'vampire');
  L.place(0, -4);
  L.G.red.castSkill('X', null);
  L.step(12);
  const frenzyHost = L.H.red.inFrenzy, frenzyGuest = L.G.red.inFrenzy && L.G.red.isRecast('X');
  L.H.red.health.current = 1000;
  L.step(2);
  L.G.red.castSkill('Z', L.G.blue.position.clone());
  L.step(30);
  const triple = L.H.blue.health.current <= L.H.blue.health.max - 2 * 350 + 20;
  const zBefore = L.H.red.position.z;
  L.G.red.castSkill('X', new THREE.Vector3(L.G.red.position.x, 0, L.G.red.position.z - 20));
  L.step(6);
  const moved = Math.abs(L.H.red.position.z - zBefore);
  check('Ma Quân của khách: X vào Huyết Cuồng (2 máy)', frenzyHost && frenzyGuest);
  check('Ma Quân của khách: Z gặm 2 lần, hút máu', triple && L.H.red.health.current > 1500, `(máu đối thủ ${L.H.blue.health.current.toFixed(0)}, máu mình ${L.H.red.health.current.toFixed(0)})`);
  check('Ma Quân của khách: X lần 2 là tốc biến', moved > 4 && L.H.red.blinkCharges === 2, `(dời ${moved.toFixed(1)}m, còn ${L.H.red.blinkCharges} lượt)`);
  check('khách thấy máu mình theo chủ phòng', Math.abs(L.G.red.health.current - L.H.red.health.current) < 60);
}
{
  // Lỗi 3: cục máu bên khách không nhấp nháy khi chủ phòng chưa cho hiện lại
  const L = link('brawler', 'mage');
  const hp = L.H.healthPacks.packs[0];
  L.H.healthPacks.setAvailable(hp, false); hp.timer = 30;
  L.G.healthPacks.packs[0].timer = -5; // đồng hồ phía khách đã "hết giờ" (lệch với chủ phòng)
  let flicker = 0, prev = null;
  for (let i = 0; i < 30; i++) {
    L.step(1);
    const on = L.G.healthPacks.packs[0].available;
    if (prev !== null && on !== prev) flicker++;
    prev = on;
  }
  check('cục máu bên khách không nhấp nháy, theo đúng chủ phòng', flicker === 0 && prev === false, `(đổi trạng thái ${flicker} lần)`);
}
{
  // Lỗi 4: tỉ số cuối trận bên khách đủ 7 mạng
  const L = link('brawler', 'mage');
  const evs = [];
  L.guest.onEvent = (ev) => evs.push(ev);
  L.H.match.deaths = { blue: 3, red: MATCH.deathsToLose - 1 };
  L.step(3);
  L.H.match.recordChampionDeath('red');
  L.host.onMatchOver(L.H.match.winner);
  L.step(1);
  const over = evs.find(e => e.e === 'over');
  check('kết thúc trận: khách nhận tỉ số cuối đủ 7 mạng', over && over.de.red === MATCH.deathsToLose && over.w === 'blue', JSON.stringify(over));
}
{
  // Lỗi 5 (phần đồng bộ): khách vào lại -> chủ phòng gửi ngay ảnh chụp, xoá thao tác cũ
  const L = link('brawler', 'mage');
  L.place(10, -10);
  L.host.input = { x: 1, z: 0, h: true, s: true };
  L.host.enabled = false; // khách vừa thoát (bot thay)
  L.host.resume();
  const sent = [];
  const origSend = L.host.send;
  L.host.send = (m) => { sent.push(m); origSend(m); };
  L.host.update(1 / 30);
  check('khách vào lại: chủ phòng gửi ảnh chụp ngay, không giữ thao tác cũ', L.host.enabled && sent.some(m => m.t === 's') && !L.host.input.h);
}

console.log('\n[Mạng] Trận đầy đủ: chủ phòng Đấu Sĩ (bot) vs khách Tiễn Nữ, trễ 2 khung hình');
{
  // 60s (trước 40s): từ khi bot biết né chiêu, bot ra chiêu ít hơn -> 40s đôi khi chỉ được 3 lần tung chiêu (sát ngưỡng)
  const r = playOnline('brawler', 'archer', 60);
  check('không lỗi ở cả 2 bên', r.errors.length === 0, r.errors.slice(0, 2).join('\n'));
  check('khách nhận ảnh chụp trạng thái', !!r.guest.state);
  check('khách điều khiển được tướng của mình (chủ phòng thấy đã tung chiêu)', r.casts.Z + r.casts.X + r.casts.C > 3, JSON.stringify(r.casts));
  check('chiêu & đòn đánh được diễn lại bên khách', r.counts.fx > 20 && r.counts.fxCast > 3, JSON.stringify(r.counts));
  check('đạn trụ / lính hiện bên khách', r.counts.pj > 5, `(pj: ${r.counts.pj})`);
  check('số sát thương gửi sang khách', r.counts.dmg > 5, `(dmg: ${r.counts.dmg})`);
  check('vị trí tướng 2 bên khớp (trung bình < 1.5m)', r.avgPosErr < 1.5, `(TB ${r.avgPosErr.toFixed(2)}m, lớn nhất ${r.maxPosErr.toFixed(1)}m)`);
  check('máu tướng 2 bên khớp (lệch ≤ 1 ảnh chụp)', r.maxHpErr < 400, `(lệch ${r.maxHpErr.toFixed(0)})`);
  check('số lính 2 bên khớp', r.minionMismatch === 0 && r.guest.minions.size > 0, `(lệch ${r.minionMismatch} lần, khách có ${r.guest.minions.size} lính)`);
  check('tỉ số 2 bên khớp', JSON.stringify(r.guest.state.de) === JSON.stringify(r.H.match.deaths));
  check('khách là con rối: tự gây sát thương thì không có tác dụng', r.G.blue.takeDamage(500, 'basic', null) === 0);
}

console.log('\n[Mạng] Mọi cặp tướng (121 cặp × 15s): diễn lại chiêu không lỗi');
{
  const bad = [];
  let worstPos = 0;
  for (const b of IDS) for (const rr of IDS) {
    const r = playOnline(b, rr, 15);
    if (r.errors.length) bad.push(`${b} vs ${rr}: ${r.errors[0].split('\n')[0]}`);
    worstPos = Math.max(worstPos, r.avgPosErr);
  }
  check('121 cặp không lỗi', bad.length === 0, '\n    ' + bad.slice(0, 5).join('\n    '));
  check('vị trí khớp ở mọi cặp (TB < 2m)', worstPos < 2, `(tệ nhất ${worstPos.toFixed(2)}m)`);
}

console.log('\n[Mạng] Điều khiển phía khách');
{
  const G = side('brawler', 'mage');
  const sent = [];
  const guest = new GuestSync({
    world: G.world, scene: G.scene, champs: { blue: G.blue, red: G.red }, me: G.red,
    towers: G.towers, healthPacks: G.healthPacks, projectiles: G.projectiles, vfx: null, send: (m) => sent.push(m)
  });
  check('tung chiêu: gửi lệnh, không tự tung', G.red.castSkill('X', new THREE.Vector3(0, 0, 0)) && sent.at(-1).a === 'cast' && G.red.orbs.length === 0);
  check('bấm lại ngay: bị chặn chờ xác nhận', !G.red.castSkill('X', new THREE.Vector3(0, 0, 0)));
  sent.length = 0;
  G.red.punch(); G.red.punch(); G.red.punch();
  check('đánh thường: gửi 1 lệnh rồi chờ hồi đòn', sent.filter(m => m.a === 'punch').length === 1);
  guest.handleEvent({ e: 'fx', w: 'red', a: 'cast', k: 'X', p: [0, 0], f: 0, o: [0, -MAP.spawnZ], v: {} });
  check('chủ phòng xác nhận: diễn lại chiêu (có cầu phép bay)', G.red.orbs.length > 0);
  check('diễn lại không trừ năng lượng', G.red.mana.current === G.red.mana.max);
}

// Hắc Giông hoá rồng: khách thấy dạng rồng + diễn lại đúng chiêu rồng (Long Độn / Long Vĩ), hết giờ về dạng thường
console.log('\n[Mạng] Hắc Giông hoá rồng');
{
  const L = link('axolotl', 'brawler');
  L.place(8, 3);
  const hc = L.H.blue, gc = L.G.blue;
  hc.rage = 100; hc.cdC = 0; hc.castPoseTimer = 0;
  hc.castSkill('C', null, null, L.H.world, null);
  L.step(8);
  check('khách thấy hoá rồng (to ra, có phần rồng)', gc.isDragon && gc.dragonParts.every(p => p.visible) && gc.isRecast('Z'));
  hc.castPoseTimer = 0;
  hc.castSkill('Z', L.H.red.position.clone(), null, L.H.world, null);
  let burrowSeen = false;
  for (let i = 0; i < 10; i++) { L.step(1); if (gc.burrow) burrowSeen = true; }
  check('khách diễn lại Long Độn (không phải Lặn Mực)', burrowSeen && !gc.isSubmerged);
  L.step(20);
  hc.castPoseTimer = 0;
  hc.castSkill('X', null, null, L.H.world, null);
  let sweepSeen = false;
  for (let i = 0; i < 10; i++) { L.step(1); if (gc.sweep) sweepSeen = true; }
  check('khách diễn lại Long Vĩ (không phải Xoáy Vĩ)', sweepSeen && !gc.xDash);
  L.step(Math.ceil(30 * (hc.dragonTimer + 0.5))); // chờ hết thời gian rồng (theo số liệu hiện tại)
  check('hết giờ: khách về dạng thường', !gc.isDragon && gc.dragonParts.every(p => !p.visible) && gc.kit.M1.reach === hc.kit.M1.reach);
}

// ---------- 2v2 QUA MẠNG: ô b0 b1 r0 r1 (giống main.js) ----------
// coop: b0 chủ phòng, b1 khách, r0 r1 bot · vs: b0 chủ phòng, b1 bot, r0 khách, r1 bot
function side2v2(ids) {
  const scene = new THREE.Scene();
  const world = new World();
  const match = new Match(MATCH.teamDeathsToLose);
  const projectiles = new ProjectileManager(scene);
  const champs = {};
  for (const [slot, id] of Object.entries(ids)) {
    const team = slot[0] === 'b' ? 'blue' : 'red';
    const c = create(scene, id, { team, spawnPoint: new THREE.Vector3((slot[1] === '0' ? -1 : 1) * 3, 0, team === 'blue' ? MAP.spawnZ : -MAP.spawnZ) });
    c.netSlot = slot;
    champs[slot] = world.add(c);
  }
  const healthPacks = new HealthPackManager(scene, world);
  const towers = [
    world.add(new CrystalTower(scene, 'blue', new THREE.Vector3(0, 0, MAP.towerZ))),
    world.add(new CrystalTower(scene, 'red', new THREE.Vector3(0, 0, -MAP.towerZ)))
  ];
  const spawner = new MinionSpawner(scene, world);
  return { scene, world, match, projectiles, champs, healthPacks, towers, spawner };
}

function playOnline2v2(fmt, ids, seconds) {
  const guestSlot = fmt === 'coop' ? 'b1' : 'r0';
  const H = side2v2(ids), G = side2v2(ids);
  const toGuest = [], toHost = [];
  const errors = [];
  let frame = 0;
  const host = new HostSync({
    world: H.world, match: H.match, spawner: H.spawner, towers: H.towers, healthPacks: H.healthPacks,
    projectiles: H.projectiles, champs: H.champs, remote: H.champs[guestSlot], vfx: null,
    send: (m) => toGuest.push({ at: frame + 2, d: JSON.stringify(m) })
  });
  H.world.onDamage = (t, a, k, s) => host.onDamage(t, a, k, s);
  H.world.onDeath = (u) => { if (u.isChampion) H.match.recordChampionDeath(u.team); host.onDeath(u); };
  const guest = new GuestSync({
    world: G.world, scene: G.scene, champs: G.champs, me: G.champs[guestSlot],
    towers: G.towers, healthPacks: G.healthPacks, projectiles: G.projectiles, vfx: null,
    send: (m) => toHost.push({ at: frame + 2, d: JSON.stringify(m) })
  });
  const evs = { fxMine: 0, fxOther: 0, death: 0 };
  const origHandle = guest.handleEvent.bind(guest);
  guest.handleEvent = (ev) => {
    if (ev.e === 'fx') { if (ev.w === guestSlot) evs.fxMine++; else evs.fxOther++; }
    if (ev.e === 'death' && ev.ch) evs.death++;
    origHandle(ev);
  };
  // Chủ phòng: mọi ô trừ ô khách do bot chơi (kể cả tướng của chủ phòng - thay cho người)
  const bots = Object.entries(H.champs).filter(([s]) => s !== guestSlot).map(([s, c]) => {
    const b = new BotController(c, H.world, 'hard'); b.laneSide = s[1] === '0' ? -1 : 1; return b;
  });
  const me = G.champs[guestSlot];
  const dt = 1 / 30;
  let sumPos = 0, nPos = 0, casts = 0;
  for (let t = 0; t < seconds; t += dt, frame++) {
    try {
      // Khách: đánh kẻ địch gần nhất
      const foes = Object.values(G.champs).filter(c => c.team !== me.team && !c.isDead);
      const opp = foes.sort((a, b) => horizontalDistance(a.position, me.position) - horizontalDistance(b.position, me.position))[0];
      if (opp && guest.state && !me.isDead) {
        const to = new THREE.Vector3(opp.position.x - me.position.x, 0, opp.position.z - me.position.z);
        const d = to.length();
        guest.sendInput(d > 6 ? to.clone().normalize() : new THREE.Vector3(), d > 6, false, dt);
        me.faceTowards(opp.position);
        me.punch(null, G.world);
        for (const k of ['Z', 'X', 'C']) if (frame % 29 === 0 && me.canCast(k) && me.castSkill(k, opp.position.clone())) casts++;
      } else guest.sendInput(new THREE.Vector3(), false, false, dt);
    } catch (e) { errors.push('khách điều khiển: ' + e.stack); }
    try {
      while (toHost.length && toHost[0].at <= frame) host.handle(JSON.parse(toHost.shift().d));
      if (!H.match.isOver) {
        H.match.time += dt;
        for (const b of bots) b.update(dt, null);
        host.applyRemoteInput(dt);
        for (const c of Object.values(H.champs)) c.update(dt, null, H.world, null);
        for (const tw of H.towers) tw.update(dt, H.world, H.projectiles, null);
        H.spawner.update(dt, H.projectiles);
        H.healthPacks.update(dt);
        H.projectiles.update(dt);
        H.world.update(dt);
        H.world.resolveCollisions();
        host.update(dt);
      }
    } catch (e) { errors.push('chủ phòng: ' + e.stack); }
    try {
      while (toGuest.length && toGuest[0].at <= frame) guest.handle(JSON.parse(toGuest.shift().d));
      guest.update(dt);
      G.world.update(dt);
    } catch (e) { errors.push('khách: ' + e.stack); }
    if (t > 2 && guest.state) {
      for (const s of Object.keys(H.champs)) {
        const h = H.champs[s], g = G.champs[s];
        if (h.isDead || g.isDead) continue;
        sumPos += horizontalDistance(h.position, g.position); nPos++;
      }
    }
  }
  let hpErr = 0;
  for (const s of Object.keys(H.champs)) hpErr = Math.max(hpErr, Math.abs(H.champs[s].health.current - G.champs[s].health.current));
  return { H, G, host, guest, errors, evs, casts, avgPos: sumPos / Math.max(1, nPos), hpErr };
}

for (const fmt of ['coop', 'vs']) {
  console.log(`\n[Mạng 2v2 · ${fmt === 'coop' ? 'cùng phe (2 bạn vs 2 bot)' : 'đối đầu (mỗi bạn + 1 bot)'}]`);
  const ids = { b0: 'tyrant', b1: 'archer', r0: 'vampire', r1: 'shadow' };
  const r = playOnline2v2(fmt, ids, 60);
  const gs = fmt === 'coop' ? 'b1' : 'r0';
  check('không lỗi JS', r.errors.length === 0, r.errors[0]?.split('\n').slice(0, 3).join(' | '));
  check('ảnh chụp có đủ 4 ô', ['b0', 'b1', 'r0', 'r1'].every(s => r.guest.state?.ch?.[s]));
  check('khách điều khiển đúng tướng (ô ' + gs + ') - chủ phòng nhận chiêu', r.casts > 0 && r.evs.fxMine > 0, `(gửi ${r.casts}, xác nhận ${r.evs.fxMine})`);
  check('khách thấy chiêu / đòn của 3 tướng còn lại', r.evs.fxOther > 20, `(${r.evs.fxOther})`);
  check('vị trí 4 tướng khớp (TB < 2m)', r.avgPos < 2, `(${r.avgPos.toFixed(2)}m)`);
  check('máu 4 tướng khớp (lệch < 400)', r.hpErr < 400, `(${Math.round(r.hpErr)})`);
  check('có tướng bị hạ, khách nhận sự kiện hạ gục', r.evs.death > 0 && r.evs.death === r.H.match.deaths.blue + r.H.match.deaths.red,
    `(khách ${r.evs.death}, chủ phòng ${r.H.match.deaths.blue + r.H.match.deaths.red})`);
  check('tướng khách đúng phe', r.G.champs[gs].team === (fmt === 'coop' ? 'blue' : 'red') && r.host.remote === r.H.champs[gs]);
}
// Dấu tên Tiễn Nữ theo TỪNG kẻ địch: cắm vào kẻ địch thứ 2 thì khách cũng thấy đúng kẻ đó
{
  const ids = { b0: 'archer', b1: 'brawler', r0: 'mage', r1: 'golem' };
  const H = side2v2(ids), G = side2v2(ids);
  const host = new HostSync({ world: H.world, match: H.match, spawner: H.spawner, towers: H.towers, healthPacks: H.healthPacks,
    projectiles: H.projectiles, champs: H.champs, remote: H.champs.b1, vfx: null, send: () => {} });
  const guest = new GuestSync({ world: G.world, scene: G.scene, champs: G.champs, me: G.champs.b1,
    towers: G.towers, healthPacks: G.healthPacks, projectiles: G.projectiles, vfx: null, send: () => {} });
  H.champs.b0.addMarks(H.champs.r1, 2);
  guest.applyState(JSON.parse(JSON.stringify(host.snapshot())));
  check('dấu tên Tiễn Nữ đúng kẻ địch thứ 2 ở máy khách', G.champs.b0.marksOn(G.champs.r1) === 2 && G.champs.b0.marksOn(G.champs.r0) === 0);
}

console.log(`\nKết quả: ${passed} đạt, ${failed} lỗi`);
process.exit(failed ? 1 : 0);
