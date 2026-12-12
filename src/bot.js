import * as THREE from 'three';
import { SKILLS, MAGE_SKILLS, TYRANT_SKILLS, GOLEM_SKILLS, ARCHER_SKILLS, VAMPIRE_SKILLS, BEAST_SKILLS, FLAME_SKILLS, FROST_SKILLS, SHADOW_SKILLS, AXOLOTL_SKILLS, BELL_SKILLS, HUNTER_SKILLS, BOT_BUILDS, TOWER, MAP, BOT_DIFFICULTY, DEFAULT_BOT_DIFFICULTY } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { missingParts } from './economy.js';

// ========================================================
// BOT ĐIỀU KHIỂN TƯỚNG ĐỐI THỦ (cả 5 tướng)
// - Máu thấp: rút về nhà hồi máu
// - Đấu Sĩ: lao vào combo (X kéo -> Z dập -> C hất tung) + đấm
// - Pháp Sư: giữ khoảng cách bắn cầu (thả diều), bị áp sát thì Z giật lùi + choáng,
//   X ném vào đối thủ, C khi đối thủ bị choáng / máu thấp
// - Bạo Quân: thấy đối thủ từ xa thì đứng tụ Hào Quang; phi giáo tốc biến áp sát (phi tiếp lần 2),
//   Thánh Vực giam đối thủ rồi bắn Mặt Trời Phán Xét
// - Hộ Vệ: áp sát thì BẮT CÓC đối thủ chạy về trụ nhà rồi Hoá Đá; Pháo Thạch -> Vật
// - Tiễn Nữ: thả diều bắn cắm tên, Phong Tiễn Trận khi giao tranh, đủ tên thì Câu Hồn Tiễn giật về,
//   bị áp sát thì Lùi Bước Tiễn Vũ
// - Ma Quân: đóng Huyết Ấn, áp sát thì Nhiếp Hồn (choáng) rồi Huyết Ảnh Phệ gặm 2 lần,
//   đối thủ chạy thì Huyết Ảnh Bộ đuổi theo
// - Vạn Thú: thả diều bắn lông vũ, đại bàng làm tê liệt rồi gọi hydra quét; bị áp sát thì sói hất văng ra
// - Hỏa Quyền: lao vào đấm, rồng lửa để quá nhiệt, xả nhiệt khi nóng / cuối quá nhiệt
// - Không lao vào trụ địch trừ khi đối thủ gần chết (chỉ ở độ khó cho phép)
// - Không có ai để đánh: dọn lính, hoặc đứng sau lính phe mình
// Mọi chỉ số phản xạ / ngắm / combo lấy từ BOT_DIFFICULTY trong skillConfig.js.
// ========================================================

const randRange = ([min, max]) => min + Math.random() * (max - min);

// Né chiêu: cách mép vùng trúng thêm bao nhiêu mét, các vòng khoảng cách & số hướng thử tìm chỗ an toàn
const DODGE_MARGIN = 0.5;
const DODGE_RINGS = [2, 3.5, 5, 7, 9, 12, 15];
const DODGE_ANGLES = 16;
// Lính địch trong khoảng này thì đứng yên (tụ Hào Quang) là bị bắn (lính bắn xa có tầm 10m)
const MINION_THREAT_RANGE = 11;

export class BotController {
  constructor(champion, world, difficulty = DEFAULT_BOT_DIFFICULTY) {
    this.champ = champion;
    this.world = world;
    this.difficulty = BOT_DIFFICULTY[difficulty] ? difficulty : DEFAULT_BOT_DIFFICULTY;
    this.cfg = BOT_DIFFICULTY[this.difficulty];
    this.thinkTimer = 0.5;
    this.skillGap = 1.0;
    this.reactTimer = this.cfg.reaction; // đếm ngược phản xạ khi mới vào giao tranh
    this.engaged = false;
    this.punchWait = 0;
    this.retreating = false;
    this.moveGoal = null;
    this.stopDistance = 1.0;
    this.sprint = false;
    this.wantPunch = null;
    this.enabled = true;
    this.kind = champion.championId || 'brawler';
    this.isMage = this.kind === 'mage';
    // Tướng đánh xa (đánh thường có tầm bắn): Pháp Sư, Tiễn Nữ
    this.isRanged = champion.kit?.M1?.range !== undefined;
    // Né chiêu: mỗi chiêu của đối thủ "tung xu" 1 lần (né hay không), nhớ theo vật thể của chiêu
    this.dodgeRolls = new WeakMap();
    this.dodgeGoal = null;
    this.dodges = 0; // số lần đã bắt đầu né (để thống kê / test)
    this.shopTimer = 1.0;
    this.target = null;   // tướng địch đang nhắm (pickTarget)
    this.laneSide = 0;    // 2v2: đứng lệch trái (-1) / phải (1) khi giữ đường cùng đồng đội
  }

  // Mua đồ theo danh sách MÓN CUỐI của tướng (BOT_BUILDS): món cuối đầu tiên chưa có là mục tiêu.
  // Đủ vàng thì mua thẳng (dùng nguyên liệu đang có); chưa đủ thì mua nguyên liệu to nhất mua được -> ghép dần.
  updateShopping(dt) {
    this.shopTimer -= dt;
    if (this.shopTimer > 0) return;
    this.shopTimer = 1.0;
    const c = this.champ;
    const build = BOT_BUILDS[this.kind] || [];
    const seen = {};
    const target = build.find(id => {
      seen[id] = (seen[id] || 0) + 1;
      return c.items.filter(x => x === id).length < seen[id];
    });
    if (!target) return;
    for (const id of missingParts(c.items, target)) {
      if (!c.buyBlock(id)) { c.buyItem(id); return; }
    }
  }

  // ---------- NÉ CHIÊU ----------
  // Đối thủ có chiêu đang bay / đang nạp (dodgeHazards) sắp trúng mình:
  // với xác suất dodgeChance, sau dodgeReaction giây thì chạy (hoặc lướt nếu không kịp) ra chỗ an toàn gần nhất.
  updateDodge(vfx) {
    const c = this.champ;
    const w = this.world;
    const cfg = this.cfg;
    if (!cfg.dodgeChance || c.isDead || !c.canAct || c.carried || c.carriedBy) {
      this.dodgeGoal = null;
      return;
    }
    // Chiêu của MỌI tướng địch (2v2 có 2 kẻ địch)
    const hazards = [];
    for (const u of w.units) {
      if (u.isChampion && u.team !== c.team && !u.isDead) hazards.push(...(u.dodgeHazards?.() ?? []));
    }
    const now = w.time;
    const dodging = [];
    for (const h of hazards) {
      let roll = this.dodgeRolls.get(h.ref);
      if (!roll) {
        roll = { dodge: Math.random() < cfg.dodgeChance, at: now };
        this.dodgeRolls.set(h.ref, roll);
      }
      const reaction = h.telegraph ? cfg.telegraphReaction : cfg.dodgeReaction;
      if (roll.dodge && now - roll.at >= reaction) dodging.push(h);
    }

    const r = c.hitRadius + DODGE_MARGIN;
    const threats = dodging.filter(h => h.hits(c.position, r));
    if (!threats.length) {
      this.dodgeGoal = null;
      return;
    }
    const safe = (p) => !dodging.some(h => h.hits(p, r));
    // Đường chạy: không được băng qua vùng nào mình CHƯA đứng trong (vùng đang đứng thì đằng nào cũng phải ra)
    const others = dodging.filter(h => !threats.includes(h));
    const pathSafe = (p) => !others.some(h => h.hits(p, r));
    if (!this.dodgeGoal || !safe(this.dodgeGoal)) {
      if (!this.dodgeGoal) this.dodges++;
      this.dodgeGoal = this.findSafeSpot(safe, pathSafe, threats.filter(h => h.dir).map(h => h.dir));
    }
    if (!this.dodgeGoal) return;

    // Chạy bộ không kịp thì lướt
    const need = horizontalDistance(c.position, this.dodgeGoal);
    const soonest = Math.min(...threats.map(h => h.timeTo(c.position)));
    const runSpeed = (c.runSpeed ?? c.sprintSpeed) * (c.moveSpeedMultiplier ?? 1) * (c.slowFactor ?? 1);
    if (need / runSpeed > soonest && c.dashCooldown <= 0 && !c.isDashing && !c.isMobilityLocked) {
      const dir = new THREE.Vector3(this.dodgeGoal.x - c.position.x, 0, this.dodgeGoal.z - c.position.z);
      if (dir.lengthSq() > 0.01) c.dash(dir.normalize(), vfx);
    }
  }

  // Đá chắn đường (world.obstacles) ngay phía trước: rẽ ngang để đi vòng thay vì húc mãi vào đá
  steerAroundObstacles(dir, goalDist) {
    const c = this.champ;
    for (const o of this.world.obstacles ?? []) {
      const tx = o.x - c.position.x, tz = o.z - c.position.z;
      const along = tx * dir.x + tz * dir.z;
      const clear = o.radius + c.hitRadius;
      if (along <= 0 || along > clear + 2 || along > goalDist) continue;
      const lat = tx * dir.z - tz * dir.x; // > 0: đá lệch về bên phải hướng đi
      if (Math.abs(lat) >= clear) continue;
      const s = lat > 0 ? -1 : 1; // rẽ sang phía ngược với đá
      const nx = dir.x * 0.35 + s * dir.z;
      const nz = dir.z * 0.35 - s * dir.x;
      const n = Math.hypot(nx, nz);
      dir.set(nx / n, 0, nz / n);
      return;
    }
  }

  // Chỗ an toàn gần nhất quanh mình; ưu tiên hướng đang muốn đi, tránh tầm trụ địch, không ra ngoài bản đồ.
  // Đạn bay thẳng (flightDirs): ưu tiên chạy vuông góc với hướng bay (chạy dọc / chéo dễ bị đạn đuổi kịp)
  findSafeSpot(safe, pathSafe, flightDirs = []) {
    const c = this.champ;
    const pref = new THREE.Vector3();
    if (this.moveGoal) {
      pref.set(this.moveGoal.x - c.position.x, 0, this.moveGoal.z - c.position.z);
      if (pref.lengthSq() > 0.01) pref.normalize();
    }
    let best = null;
    let bestScore = Infinity;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    for (const d of DODGE_RINGS) {
      for (let i = 0; i < DODGE_ANGLES; i++) {
        const a = (i / DODGE_ANGLES) * Math.PI * 2;
        const sx = Math.sin(a), sz = Math.cos(a);
        p.set(c.position.x + sx * d, 0, c.position.z + sz * d);
        q.copy(p);
        this.world.clampToBounds(q, c.hitRadius);
        if (q.distanceToSquared(p) > 1e-6 || !safe(p)) continue;
        // Đường chạy tới đó cũng không được cắt ngang vùng trúng (vd. làn đá bên cạnh)
        let pathOk = true;
        for (const k of [0.3, 0.6]) {
          q.set(c.position.x + sx * d * k, 0, c.position.z + sz * d * k);
          if (!pathSafe(q)) { pathOk = false; break; }
        }
        if (!pathOk) continue;
        let along = 0;
        for (const f of flightDirs) along = Math.max(along, Math.abs(sx * f.x + sz * f.z));
        let score = d * (1 + 1.5 * along) - 1.5 * (sx * pref.x + sz * pref.z);
        if (this.underEnemyTower(p)) score += 6;
        if (score < bestScore) { bestScore = score; best = p.clone(); }
      }
    }
    return best;
  }

  // Tầm đánh thường tới mục tiêu (tính cả thân mục tiêu)
  attackRange(target) {
    if (this.isRanged) return this.champ.kit.M1.range - 0.8;
    const reach = this.champ.kit?.M1?.reach ?? SKILLS.M1.reach;
    return reach + (target.hitRadius ?? 1) - 0.6;
  }

  // Chiêu thoát thân khi bị đuổi lúc rút lui (null: không có)
  get escapeKey() {
    return { brawler: 'X', mage: 'Z', golem: 'Z', tyrant: null, archer: 'C', vampire: 'X', beast: 'X', flame: 'X', frost: 'X', shadow: 'X', axolotl: 'Z', bell: 'X' }[this.kind] ?? null;
  }

  // Chiêu dọn lính tụ đông: { key, radius, range } (null: chỉ đánh thường)
  get clearSkill() {
    if (this.kind === 'brawler') return { key: 'Z', radius: SKILLS.Z.radius, range: 12 };
    if (this.kind === 'golem') return { key: 'X', radius: GOLEM_SKILLS.X.hitRadius * 3, range: GOLEM_SKILLS.X.range };
    return null;
  }

  // Tung chiêu theo phím, dùng chung cho mọi tướng
  cast(key, aim, vfx) {
    return this.champ.castSkill(key, aim, vfx, this.world, null);
  }

  get enemyTeam() {
    return this.champ.team === 'blue' ? 'red' : 'blue';
  }

  // ---------- CHỌN MỤC TIÊU (2v2: nhiều tướng địch) ----------
  // Tướng địch thấy được, điểm thấp nhất: gần, yếu máu, đang bị khống chế, đang đánh đồng đội của mình.
  // Giữ mục tiêu cũ (cộng điểm) để không đổi qua đổi lại liên tục. 1v1: luôn là đối thủ duy nhất.
  pickTarget() {
    const c = this.champ;
    const w = this.world;
    const foes = w.units.filter(u => u.isChampion && u.team !== c.team && !u.isDead && w.canSee(c.team, u));
    if (foes.length <= 1) return (this.target = foes[0] ?? null);
    const allies = this.allyChampions();
    let best = null;
    let bestScore = Infinity;
    for (const u of foes) {
      let s = horizontalDistance(c.position, u.position);
      s -= (1 - u.health.ratio) * 10;
      if (u.isControlled) s -= 4;
      if (allies.some(a => horizontalDistance(a.position, u.position) < 9)) s -= 3;
      if (u === this.target) s -= 4;
      if (s < bestScore) { bestScore = s; best = u; }
    }
    return (this.target = best);
  }

  // Tướng phe mình còn sống (trừ bản thân)
  allyChampions() {
    const c = this.champ;
    return this.world.units.filter(u => u.isChampion && u.team === c.team && u !== c && !u.isDead);
  }

  // Đồng đội đang đánh nhau với `foe` (đứng gần nó) -> chạy tới giúp dù hơi xa
  allyFighting(foe) {
    return !!foe && this.allyChampions().some(a => horizontalDistance(a.position, foe.position) < 12);
  }

  // Bị đông đánh: tướng địch thấy được trong 14m nhiều hơn phe mình (tính cả bản thân) quanh đó
  outnumbered() {
    const c = this.champ;
    const w = this.world;
    const near = (u) => horizontalDistance(c.position, u.position) < 14;
    const foes = w.units.filter(u => u.isChampion && u.team !== c.team && !u.isDead && w.canSee(c.team, u) && near(u)).length;
    if (foes < 2) return false;
    return foes > 1 + this.allyChampions().filter(near).length;
  }

  underEnemyTower(pos, margin = 1.5) {
    const t = this.world.tower(this.enemyTeam);
    return !!(t && !t.isDead && horizontalDistance(pos, t.position) <= TOWER.range + margin);
  }

  aimAt(pos) {
    const err = this.cfg.aimError;
    return new THREE.Vector3(
      pos.x + (Math.random() - 0.5) * err,
      0,
      pos.z + (Math.random() - 0.5) * err
    );
  }

  // Có chịu dùng chiêu lần này không; không thì chần chừ một lúc
  willCast(chance = this.cfg.skillChance) {
    if (Math.random() < chance) return true;
    this.skillGap = this.cfg.hesitate;
    return false;
  }

  think(vfx) {
    const c = this.champ;
    const w = this.world;
    this.wantPunch = null;
    this.sprint = false;

    const hp = c.health.ratio;
    if (this.retreating && hp > 0.85) this.retreating = false;
    if (!this.retreating && hp < this.cfg.retreatHp) this.retreating = true;
    // 2v2: một mình gặp 2 kẻ địch mà đã mất kha khá máu thì rút sớm hơn
    if (!this.retreating && hp < this.cfg.retreatHp + 0.2 && this.outnumbered()) this.retreating = true;

    const home = new THREE.Vector3(0, 0, c.team === 'red' ? -MAP.spawnZ : MAP.spawnZ);
    const opp = this.pickTarget();
    const oppVisible = !!opp;
    const oppDist = oppVisible ? horizontalDistance(c.position, opp.position) : Infinity;

    // 0. HỘ VỆ ĐANG BẮT CÓC: khiêng con tin về trụ nhà rồi hoá đá (ưu tiên trên hết)
    if (this.kind === 'golem' && c.carried && c.carried.team !== c.team) {
      this.kidnapRun(vfx);
      return;
    }

    // BẠO QUÂN: thấy đối thủ ở xa thì đứng tụ Hào Quang trước khi lao vào
    if (this.kind === 'tyrant') {
      const gather = this.shouldGather(opp, oppVisible, oppDist, hp);
      c.setGathering(gather);
      if (gather) {
        this.moveGoal = null;
        return;
      }
    }

    // 1. RÚT LUI: về nhà, hoặc ăn cục máu nếu gần hơn
    if (this.retreating) {
      this.engaged = false;
      this.moveGoal = home;
      this.stopDistance = 2;
      this.sprint = true;
      const homeDist = horizontalDistance(c.position, home);
      for (const pack of w.healthPacks || []) {
        if (!pack.available) continue;
        const d = horizontalDistance(c.position, pack.position);
        if (d < homeDist && d < 30 && (!oppVisible || horizontalDistance(opp.position, pack.position) > 8)) {
          this.moveGoal = pack.position;
          this.stopDistance = 0.5;
        }
      }
      // Bị đuổi sát: Đấu Sĩ dậm đất làm choáng, Pháp Sư giật lùi + tung cầu choáng,
      // Hộ Vệ Cõng Chạy (tăng tốc - nếu đối thủ đứng sát thì khiêng luôn về nhà)
      // Ảnh Sát: rút lui thì đổi sang Trăng Tròn (+20% tốc chạy)
      if (this.kind === 'shadow' && !c.isFullMoon && c.canCast('C') && this.skillGap <= 0) {
        if (this.cast('C', null, vfx)) this.skillGap = 0.3;
      }
      const escapeKey = this.escapeKey;
      if (escapeKey && oppVisible && oppDist < 8 && c.canCast(escapeKey) && this.skillGap <= 0 && this.willCast()) {
        // Ma Quân đang Huyết Cuồng: X là tốc biến -> tốc biến về phía nhà, không lao vào đối thủ.
        // Ảnh Sát: X lướt TỚI -> lướt về phía nhà
        // Campa: X úp chuông lên chính mình (giáp + đẩy lùi kẻ đuổi)
        const aim = c.isRecast?.(escapeKey) || this.kind === 'shadow' ? home.clone() : (this.kind === 'bell' ? c.position.clone() : this.aimAt(opp.position));
        this.cast(escapeKey, aim, vfx);
        this.skillGap = randRange(this.cfg.skillGap);
      } else if (this.kind === 'shadow' && oppVisible && oppDist < 6 && !c.canCast('X') && c.canCast('Z') && this.skillGap <= 0 && this.willCast()) {
        // Ảnh Sát hết X: tốc biến Z về phía nhà
        this.cast('Z', home.clone(), vfx);
        this.skillGap = randRange(this.cfg.skillGap);
      }
      return;
    }

    // PHÁP SƯ KẾT LIỄU KẺ BỎ CHẠY (combo của người dùng): Z ngắm ra SAU LƯNG -> giật lùi thành lao lên 6m,
    // rồi Xóa Trắng ngay
    if (this.kind === 'mage' && oppVisible && this.mageExecute(opp, oppDist, vfx)) return;

    // 2. GIAO TRANH VỚI TƯỚNG ĐỊCH
    // (2v2: đồng đội đang đánh nhau với kẻ địch thì chạy tới giúp từ xa hơn)
    if (oppVisible && (oppDist < 18 || (oppDist < 32 && this.allyFighting(opp)))) {
      const oppUnderTower = this.underEnemyTower(opp.position, 0);
      const canDive = this.cfg.canDive && opp.health.ratio < 0.3 && hp > 0.5;
      if (!oppUnderTower || canDive) {
        if (!this.engaged) {
          this.engaged = true;
          this.reactTimer = this.cfg.reaction;
        }
        if (this.kind === 'mage') this.fightMage(opp, oppDist, vfx);
        else if (this.kind === 'tyrant') this.fightTyrant(opp, oppDist, vfx);
        else if (this.kind === 'golem') this.fightGolem(opp, oppDist, vfx);
        else if (this.kind === 'archer') this.fightArcher(opp, oppDist, vfx);
        else if (this.kind === 'vampire') this.fightVampire(opp, oppDist, vfx);
        else if (this.kind === 'beast') this.fightBeast(opp, oppDist, vfx);
        else if (this.kind === 'flame') this.fightFlame(opp, oppDist, vfx);
        else if (this.kind === 'frost') this.fightFrost(opp, oppDist, vfx);
        else if (this.kind === 'shadow') this.fightShadow(opp, oppDist, vfx);
        else if (this.kind === 'axolotl') this.fightAxolotl(opp, oppDist, vfx);
        else if (this.kind === 'bell') this.fightBell(opp, oppDist, vfx);
        else if (this.kind === 'hunter') this.fightHunter(opp, oppDist, vfx);
        else this.fight(opp, oppDist, vfx);
        return;
      }
    }
    this.engaged = false;

    // 3. DỌN LÍNH
    const enemyTower = w.tower(this.enemyTeam);
    const towerBusyWithMinion = enemyTower && enemyTower.target && enemyTower.target.isMinion;
    let best = null;
    let bestD = Infinity;
    for (const u of w.enemiesOf(c.team)) {
      if (!u.isMinion || !w.canSee(c.team, u)) continue;
      if (this.underEnemyTower(u.position) && !towerBusyWithMinion) continue;
      const d = horizontalDistance(c.position, u.position);
      if (d < 16 && d < bestD) { bestD = d; best = u; }
    }
    // Phá trụ khi lính phe mình đang đỡ đòn
    if (!best && enemyTower && !enemyTower.isDead && towerBusyWithMinion) {
      best = enemyTower;
      bestD = horizontalDistance(c.position, enemyTower.position);
    }
    if (best) {
      this.moveGoal = best.position;
      // Pháp Sư đứng xa bắn, Đấu Sĩ áp sát đấm
      this.stopDistance = this.isRanged ? this.champ.kit.M1.range - 3 : 2.4 + best.hitRadius;
      if (bestD <= this.attackRange(best)) this.wantPunch = best;
      // Lính tụ đông + dư năng lượng: dùng chiêu diện rộng của tướng để dọn nhanh
      const clear = this.clearSkill;
      if (clear && best.isMinion && c.mana.ratio > 0.7 && this.skillGap <= 0 && c.canCast(clear.key) && bestD < clear.range) {
        const near = w.enemiesOf(c.team).filter(u => u.isMinion && horizontalDistance(u.position, best.position) < clear.radius).length;
        if (near >= 2) {
          this.cast(clear.key, best.position.clone(), vfx);
          this.skillGap = 1.2;
        }
      }
      return;
    }

    // 4. GIỮ ĐƯỜNG: đứng sau lính phe mình, hoặc trước trụ nhà
    const forward = c.team === 'red' ? 1 : -1;
    let frontZ = forward * -MAP.towerZ + forward * 6;
    for (const u of w.alliesOf(c.team)) {
      if (!u.isMinion) continue;
      if (forward * u.position.z > forward * frontZ) frontZ = u.position.z;
    }
    let goalZ = frontZ - forward * 5;
    let goalX = c.position.x * 0.5;
    // 2v2: đi cùng đồng đội (đồng đội lên trước thì theo sát phía sau, không bỏ đồng đội một mình),
    // đứng lệch sang một bên (laneSide) để 2 tướng không chồng lên nhau
    const allies = this.allyChampions();
    if (allies.length) {
      for (const a of allies) {
        const z = a.position.z - forward * 3;
        if (forward * z > forward * goalZ && !this.underEnemyTower(new THREE.Vector3(goalX, 0, z))) goalZ = z;
      }
      goalX = (this.laneSide ?? 0) * 6;
    }
    this.moveGoal = new THREE.Vector3(goalX, 0, goalZ);
    this.stopDistance = 2.5;
  }

  fight(opp, dist, vfx) {
    const c = this.champ;
    const w = this.world;
    const cfg = this.cfg;

    this.moveGoal = opp.position;
    this.stopDistance = 2.6;
    this.sprint = dist > 8;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const inC = c.canCast('C') && dist <= SKILLS.C.radius * 0.45;
      if (inC && opp.isControlled) {
        // Nối combo khi đối thủ đang bị choáng: độ khó thấp hay bỏ lỡ
        if (this.willCast(cfg.comboChance)) cast = c.castSkillC(vfx, w, null);
      } else if (inC && opp.health.ratio < 0.5) {
        if (this.willCast()) cast = c.castSkillC(vfx, w, null);
      } else if (c.canCast('X') && dist > 3 && dist <= SKILLS.X.length * cfg.xRangeFactor) {
        if (this.willCast()) cast = c.castSkillX(this.aimAt(opp.position), vfx, w, null);
      } else if (c.canCast('Z') && dist >= 5 && dist <= SKILLS.Z.maxRange) {
        if (this.willCast()) cast = c.castSkillZ(this.aimAt(opp.position), vfx, w, null);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // PHÁP SƯ: thả diều - giữ khoảng cách, bắn cầu, chiêu khống chế khi bị áp sát
  fightMage(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = MAGE_SKILLS;
    const keepDist = K.M1.range - 2.5; // theo tầm bắn (11 -> 13m thì đứng xa hơn)

    // Đứng ở điểm cách đối thủ keepDist trên đường nối (xa thì tiến, gần thì lùi)
    const away = new THREE.Vector3(c.position.x - opp.position.x, 0, c.position.z - opp.position.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, c.team === 'red' ? -1 : 1);
    away.normalize();
    this.moveGoal = opp.position.clone().addScaledVector(away, keepDist);
    this.world.clampToBounds?.(this.moveGoal, c.hitRadius);
    this.stopDistance = 1.0;
    this.sprint = dist > K.M1.range + 4;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const aim = this.aimAt(opp.position);
      if (c.canCast('Z') && dist <= 5.5) {
        // Bị áp sát: giật lùi, tung cầu choáng vào mặt đối thủ
        if (this.willCast()) cast = this.cast('Z', opp.position.clone(), vfx);
      } else if (c.canCast('C') && dist <= K.C.range && opp.isControlled) {
        if (this.willCast(cfg.comboChance)) cast = this.cast('C', opp.position.clone(), vfx);
      } else if (c.canCast('C') && dist <= K.C.range && opp.health.ratio < 0.5) {
        if (this.willCast()) cast = this.cast('C', aim, vfx);
      } else if (c.canCast('X') && dist <= K.X.range) {
        // Cầu đuổi: chỉ cần đối thủ trong tầm đánh thường
        if (this.willCast()) cast = this.cast('X', opp.position.clone(), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // Đối thủ đủ yếu để 1 phát Xóa Trắng kết liễu, đang ở ngoài tầm giao tranh (đã bỏ chạy):
  // - trong tầm C: tung C luôn (ngắm đón đầu theo thời gian cầu bay)
  // - ngoài tầm C chưa quá 1 cú lao: Z ngắm ngược ra sau để lao lên, lượt nghĩ sau tung C
  // Mức Dễ không biết combo này. Trả về true khi đang thực hiện (bỏ qua phần còn lại của lượt nghĩ).
  mageExecute(opp, dist, vfx) {
    const c = this.champ;
    const K = MAGE_SKILLS;
    this.trackOpp(opp);
    const chasing = this.mageChase && this.world.time < this.mageChase.until;
    if (!chasing) this.mageChase = null;
    if (this.cfg.comboChance < 0.4 || this.retreating) return false;
    if (!chasing && (dist < 18 || opp.health.current > K.C.damage)) return false;
    if (!c.canCast('C') || this.skillGap > 0) return chasing;

    if (dist <= K.C.range) {
      const v = this.oppVel;
      const p = opp.position;
      const aim = v ? new THREE.Vector3(p.x + v.x * K.C.travelTime, 0, p.z + v.z * K.C.travelTime) : p.clone();
      this.mageChase = null;
      if (this.cast('C', this.aimAt(aim), vfx)) this.skillGap = randRange(this.cfg.skillGap);
      return true;
    }
    if (chasing || dist > K.C.range + K.Z.backDistance - 1.5 || !c.canCast('Z') || c.isMobilityLocked) return chasing;
    // Chỗ lao tới không được nằm trong tầm trụ địch (trừ khi độ khó dám lao trụ)
    const fwd = new THREE.Vector3(opp.position.x - c.position.x, 0, opp.position.z - c.position.z).normalize();
    const landing = c.position.clone().addScaledVector(fwd, K.Z.backDistance);
    if (this.underEnemyTower(landing) && !this.cfg.canDive) return false;
    if (!this.willCast(this.cfg.comboChance)) return false;
    const behind = c.position.clone().addScaledVector(fwd, -5);
    if (this.cast('Z', behind, vfx)) {
      this.mageChase = { until: this.world.time + 1.0 };
      this.skillGap = 0; // C ngay lượt nghĩ sau
      this.moveGoal = opp.position;
      this.sprint = true;
      return true;
    }
    return false;
  }

  // ---------- BẠO QUÂN ----------
  // Tụ Hào Quang khi đối thủ còn ở xa (chưa áp sát được), đủ máu, chưa đầy.
  // Mức Dễ không biết tụ (comboChance thấp).
  // Giáo đã hồi & đối thủ trong tầm phi thì phi giáo chứ không đứng tụ;
  // lính địch đang ở gần (đứng tụ là bị bắn mất bậc) cũng không tụ.
  shouldGather(opp, oppVisible, oppDist, hp) {
    const c = this.champ;
    if (this.retreating || hp < 0.5 || c.isEmpowered || this.cfg.comboChance < 0.4) return false;
    if (!oppVisible || oppDist < 10 || oppDist > 22) return false;
    if (c.zRecastTimer > 0) return false;
    if (c.canCast('Z') && oppDist <= TYRANT_SKILLS.Z.range * 0.9) return false;
    if (this.enemyMinionNear(MINION_THREAT_RANGE)) return false;
    // Đang đứng trong tầm trụ địch thì không đứng yên tụ
    return !this.underEnemyTower(c.position);
  }

  enemyMinionNear(range) {
    const c = this.champ;
    return this.world.enemiesOf(c.team).some(u => u.isMinion && !u.isDead && horizontalDistance(c.position, u.position) <= range);
  }

  // Ngắm đón đầu: vận tốc đối thủ ước lượng từ vị trí giữa 2 lần nghĩ, đạn bay tốc độ speed.
  // Mức Dễ không biết đón đầu.
  trackOpp(opp) {
    const p = opp.position;
    const now = this.world.time;
    const prev = this.oppTrack;
    this.oppTrack = { ref: opp, x: p.x, z: p.z, t: now };
    this.oppVel = null;
    if (!prev || prev.ref !== opp) return;
    const dt = now - prev.t;
    if (dt <= 0 || dt > 0.6) return;
    const vx = (p.x - prev.x) / dt, vz = (p.z - prev.z) / dt;
    if (vx * vx + vz * vz > 30 * 30) return; // dịch chuyển tức thời (tốc biến), không phải chạy
    this.oppVel = { x: vx, z: vz };
  }

  leadAim(opp, speed) {
    const p = opp.position;
    const v = this.oppVel;
    if (!v || this.cfg.comboChance < 0.4) return this.aimAt(p);
    const flight = horizontalDistance(this.champ.position, p) / speed;
    return this.aimAt(new THREE.Vector3(p.x + v.x * flight, 0, p.z + v.z * flight));
  }

  fightTyrant(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = TYRANT_SKILLS;
    this.trackOpp(opp);

    this.moveGoal = opp.position;
    this.stopDistance = 2.6;
    this.sprint = dist > 8;

    // Thánh Vực chỉ giam địch: tia C đã bắn mà đấu tay đôi trong vòng đang thua
    // (đối thủ cận chiến) thì bước ra ngoài vòng chờ - nó không đuổi ra được.
    const s = c.sanctuary;
    const oppMelee = opp.kit?.M1?.range === undefined;
    if (s?.trapped?.has(opp) && oppMelee && !c.canCast('C') && c.zRecastTimer <= 0 &&
        c.health.ratio < opp.health.ratio + 0.1 && this.cfg.comboChance >= 0.4) {
      const out = new THREE.Vector3(c.position.x - s.center.x, 0, c.position.z - s.center.z);
      if (out.lengthSq() < 1) out.set(c.position.x - opp.position.x, 0, c.position.z - opp.position.z);
      if (out.lengthSq() < 0.01) out.set(0, 0, c.team === 'red' ? -1 : 1);
      out.setLength(K.X.radius + 5);
      this.moveGoal = s.center.clone().add(out);
      this.world.clampToBounds?.(this.moveGoal, c.hitRadius);
      this.stopDistance = 1.0;
      this.sprint = true;
      if (dist <= this.attackRange(opp)) this.wantPunch = opp;
      return;
    }

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const trapped = !!c.sanctuary?.trapped?.has(opp);
      const lethal = opp.health.current <= c.beamDamage();
      if (c.canCast('C') && dist <= K.C.length * 0.85 && (c.isEmpowered || trapped || opp.isControlled || lethal)) {
        // Mặt Trời Phán Xét: đối thủ bị giam / bị khống chế thì gần như chắc trúng
        const chance = trapped || opp.isControlled ? cfg.comboChance : cfg.skillChance;
        if (this.willCast(chance)) cast = this.cast('C', opp.position.clone(), vfx);
      } else if (c.zRecastTimer > 0 && c.canCast('Z')) {
        // Phi giáo lần 2 = giáo siêu xa 1000 sát thương (không tốc biến): phi ngay, gần cũng trúng
        if (this.willCast()) cast = this.cast('Z', this.leadAim(opp, K.Z.superSpeed), vfx);
      } else if (c.canCast('X') && dist <= 7 && (c.canCast('C') || opp.health.ratio < 0.5)) {
        // Thánh Vực: giam đối thủ để chuẩn bị tia C
        if (this.willCast()) cast = this.cast('X', null, vfx);
      } else if (c.canCast('Z') && dist >= 5 && dist <= K.Z.range * 0.9) {
        // Phi giáo áp sát (trúng thì tốc biến tới), ngắm đón đầu
        if (this.willCast()) cast = this.cast('Z', this.leadAim(opp, K.Z.speed), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- HỘ VỆ ----------
  get ownTower() {
    const t = this.world.tower(this.champ.team);
    return t && !t.isDead ? t : null;
  }

  fightGolem(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = GOLEM_SKILLS;

    this.moveGoal = opp.position;
    this.stopDistance = 2.8;
    this.sprint = dist > 8;

    const tower = this.ownTower;
    const nearOwnTower = !!tower && horizontalDistance(c.position, tower.position) <= TOWER.range;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      if (c.canCast('Z') && c.canCast('C') && dist <= K.Z.carryRange * 0.85 && !opp.isUnstoppable) {
        // Bắt cóc: cõng đối thủ lên lưng (kidnapRun lo phần khiêng về trụ + hoá đá)
        if (this.willCast(cfg.comboChance)) cast = this.cast('Z', null, vfx);
      } else if (c.canCast('C') && dist <= K.C.radius * 0.8 && (nearOwnTower || opp.health.ratio < 0.35)) {
        // Gần trụ nhà (hoặc đối thủ yếu): hoá đá cho trụ / lính bắn
        if (this.willCast()) cast = this.cast('C', null, vfx);
      } else if (c.slapTimer > 0 && dist <= K.X.slapRange) {
        // Pháo Thạch đã trúng: Vật (quật ra sau lưng)
        if (this.willCast()) cast = this.cast('X', opp.position.clone(), vfx);
      } else if (c.slapTimer <= 0 && c.canCast('X') && dist <= K.X.range * 0.9) {
        if (this.willCast()) cast = this.cast('X', this.aimAt(opp.position), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- TIỄN NỮ ----------
  // Thả diều giữ cách ~10m, bắn cắm tên. Đối thủ áp sát: C lùi + mưa tên lên đầu.
  // Đủ tên (hoặc đối thủ bỏ chạy / yếu máu) thì X giật về. Đánh nhau thì cắm Phong Tiễn Trận.
  fightArcher(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = ARCHER_SKILLS;
    const keepDist = K.M1.range - 2; // theo tầm bắn (đứng cố định 10m thì tầm 11m không với tới)

    const away = new THREE.Vector3(c.position.x - opp.position.x, 0, c.position.z - opp.position.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, c.team === 'red' ? -1 : 1);
    away.normalize();
    // Đang đứng trong vùng gió thì ở lại trong vùng để hưởng buff
    this.moveGoal = c.inZone && dist <= K.M1.range ? c.position.clone() : opp.position.clone().addScaledVector(away, keepDist);
    this.world.clampToBounds?.(this.moveGoal, c.hitRadius);
    this.stopDistance = 1.0;
    this.sprint = dist > K.M1.range + 4;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const marks = c.marksOn(opp);
      const fleeing = dist > K.M1.range - 1;
      // Đối thủ cận chiến: giật về là tự kéo nó vào mặt mình -> chỉ giật khi nó bỏ chạy / sắp chết
      const oppMelee = opp.kit?.M1?.range === undefined;
      const wantPull = oppMelee
        ? marks >= 2 && (fleeing || opp.health.current <= marks * K.X.damagePerArrow * 1.2)
        : marks >= 4 || (marks >= 2 && (fleeing || opp.health.ratio < 0.3));
      if (c.canCast('C') && dist <= 5.5) {
        // Bị áp sát: lùi ra sau, mưa tên lên đầu kẻ đuổi theo
        if (this.willCast()) cast = this.cast('C', opp.position.clone(), vfx);
      } else if (c.canCast('X') && marks > 0 && wantPull) {
        // Đủ tên, hoặc đối thủ bỏ chạy / yếu máu: giật về + làm chậm
        if (this.willCast(marks >= 4 ? cfg.comboChance + 0.3 : cfg.skillChance)) cast = this.cast('X', null, vfx);
      } else if (c.canCast('C') && dist <= K.C.rainLength - 2 && (opp.isControlled || opp.isSlowed || opp.health.ratio < 0.35)) {
        if (this.willCast(cfg.comboChance)) cast = this.cast('C', this.aimAt(opp.position), vfx);
      } else if (c.canCast('Z') && !c.zone && dist <= K.M1.range + 1) {
        if (this.willCast()) cast = this.cast('Z', null, vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- MA QUÂN ----------
  // Đóng ấn từ xa -> áp sát thì choáng (X) -> gặm 2 lần (Z) -> đối thủ chạy thì tốc biến (X) đuổi.
  // Hết X thì vẫn Z cắn hút máu khi máu thấp hoặc đối thủ đứng ngoài tầm đánh.
  fightVampire(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = VAMPIRE_SKILLS;

    this.moveGoal = opp.position;
    this.stopDistance = 2.6;
    this.sprint = dist > 7;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const aim = opp.position.clone();
      const canBlinkX = c.isRecast('X') && c.canCast('X');
      if (c.hasZCharges && c.canCast('Z') && dist <= K.Z.range) {
        // Sau Huyết Ấn: Z liền 3 lần không hồi chiêu (tự khoá vào mục tiêu mang ấn)
        if (this.willCast(cfg.comboChance + 0.3)) cast = this.cast('Z', aim, vfx);
      } else if (c.inFrenzy && c.canCast('Z') && dist <= K.Z.range) {
        // Huyết Cuồng: cắn trúng là gặm 2 lần (đối thủ đang choáng thì gần như chắc trúng)
        if (this.willCast(opp.isControlled ? cfg.comboChance : cfg.skillChance)) cast = this.cast('Z', aim, vfx);
      } else if (canBlinkX && dist > 4 && dist <= K.X.blinkDistance + 5) {
        // Đối thủ chạy khỏi tầm: tốc biến đuổi
        if (this.willCast()) cast = this.cast('X', aim, vfx);
      } else if (c.canCast('C') && !c.isMarked(opp) && dist <= K.C.range * 0.9 && (c.canCast('Z') || c.canCast('X'))) {
        // Đóng ấn trước khi lao vào (khoá lướt + tăng sát thương + Z tự khoá)
        if (this.willCast()) cast = this.cast('C', aim, vfx);
      } else if (!c.isRecast('X') && c.canCast('X') && dist <= K.X.radius * 0.85) {
        // Sát người: choáng & vào Huyết Cuồng
        if (this.willCast(cfg.comboChance + 0.3)) cast = this.cast('X', null, vfx);
      } else if (c.canCast('Z') && dist <= K.Z.range && dist > 3 &&
                 (c.getCooldown('X') > 2 || c.health.ratio < 0.5 || opp.health.ratio < 0.25)) {
        // Không chờ được X: tốc biến cắn hút máu
        if (this.willCast()) cast = this.cast('Z', this.aimAt(opp.position), vfx);
      } else if (c.canCast('Z') && !c.inFrenzy && dist > K.X.radius && dist <= K.Z.range && c.canCast('X')) {
        // Áp sát bằng Z để X ngay sau đó
        if (this.willCast()) cast = this.cast('Z', this.aimAt(opp.position), vfx);
      }
      // Chuỗi tốc biến / gặm trong Huyết Cuồng nối nhanh hơn
      if (cast) this.skillGap = c.inFrenzy || c.hasZCharges ? Math.min(0.35, randRange(cfg.skillGap)) : randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- VẠN THÚ ----------
  // Thả diều giữ cách ~8m bắn lông vũ. Bị áp sát: sói hất văng ra. Đại bàng làm tê liệt,
  // đối thủ đang tê liệt / bị khống chế (hoặc yếu máu) thì gọi hydra quét.
  fightBeast(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = BEAST_SKILLS;
    const keepDist = K.M1.range - 2;

    const away = new THREE.Vector3(c.position.x - opp.position.x, 0, c.position.z - opp.position.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, c.team === 'red' ? -1 : 1);
    away.normalize();
    this.moveGoal = opp.position.clone().addScaledVector(away, keepDist);
    this.world.clampToBounds?.(this.moveGoal, c.hitRadius);
    this.stopDistance = 1.0;
    this.sprint = dist > K.M1.range + 4;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const aim = opp.position.clone();
      const locked = opp.isParalyzed || opp.isControlled || opp.isSlowed;
      if (c.canCast('X') && dist <= 5.5) {
        // Bị áp sát: sói táp hất văng đối thủ ra
        if (this.willCast()) cast = this.cast('X', aim, vfx);
      } else if (c.canCast('C') && dist <= K.C.length * 0.8 && locked) {
        // Đối thủ tê liệt / bị khống chế: hydra quét gần như chắc trúng
        if (this.willCast(cfg.comboChance)) cast = this.cast('C', aim, vfx);
      } else if (c.canCast('C') && dist <= K.C.length * 0.7 && opp.health.ratio < 0.4) {
        if (this.willCast()) cast = this.cast('C', aim, vfx);
      } else if (c.canCast('Z') && dist <= K.Z.range * 0.9) {
        if (this.willCast()) cast = this.cast('Z', this.aimAt(opp.position), vfx);
      } else if (c.canCast('X') && dist <= K.X.range + 0.5 && c.mana.ratio > 0.5) {
        // Sói táp tới ~10m (tính cả thân mục tiêu): thả diều ở 9m vẫn táp được
        if (this.willCast()) cast = this.cast('X', this.aimAt(opp.position), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- HỎA QUYỀN ----------
  // Lao vào (Z), rồng lửa (C) khi đã nóng / đối thủ yếu -> quá nhiệt đánh x2;
  // Xả Nhiệt (X) khi nhiệt cao, hoặc cuối quá nhiệt / máu thấp để tắt quá nhiệt (dồn sát thương tối đa).
  fightFlame(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = FLAME_SKILLS;
    this.moveGoal = opp.position;
    this.stopDistance = 2.6;
    this.sprint = dist > 8;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const aim = this.aimAt(opp.position);
      const near = dist <= K.X.radius + (c.isOverheated ? 0.5 : -0.8); // quá nhiệt: xả cả khi đối thủ vừa bị đấm văng ra
      // Đang quá nhiệt: xả khi sắp hết (dồn tối đa x2) / máu thấp / đối thủ sắp chết; chưa quá nhiệt: xả khi đã khá nóng
      const ventNow = c.isOverheated ? (c.overheatTimer < 2.5 || c.health.ratio < 0.35 || opp.health.ratio < 0.3) : c.heat >= 55;
      if (c.canCast('X') && near && ventNow) {
        if (this.willCast(cfg.comboChance + 0.2)) cast = this.cast('X', null, vfx);
      } else if (c.canCast('C') && dist <= K.C.length * 0.8 && !c.isOverheated && (c.heat >= 40 || opp.health.ratio < 0.5 || opp.isControlled)) {
        if (this.willCast()) cast = this.cast('C', aim, vfx);
      } else if (c.canCast('Z') && dist >= 4 && dist <= K.Z.range + 1) {
        if (this.willCast()) cast = this.cast('Z', aim, vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- HẮC GIÔNG ----------
  // Dạng thường: lặn (Z) áp sát -> tới sát thì X trồi lên lao xoáy; đánh nhau tích nộ.
  // Đầy nộ + đối thủ ở gần: C hoá rồng. Dạng rồng: Long Độn (Z) xé đất từ xa, Long Vĩ (X) khi đứng sát.
  fightAxolotl(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = AXOLOTL_SKILLS;
    this.moveGoal = opp.position;
    this.stopDistance = c.isSubmerged ? 1.2 : 2.6;
    this.sprint = dist > 8;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const aim = this.aimAt(opp.position);
      if (c.isSubmerged) {
        // Đang lặn: tới sát thì trồi lên lao xoáy (combo Z -> X)
        if (dist <= 3.5 && c.canCast('X')) cast = this.cast('X', aim, vfx);
      } else if (c.isDragon) {
        if (c.canCast('X') && dist <= K.DRAGON_X.radius - 0.8) {
          cast = this.cast('X', null, vfx);
        } else if (c.canCast('Z') && dist >= 3 && dist <= K.DRAGON_Z.distance) {
          if (this.willCast(cfg.comboChance + 0.3)) cast = this.cast('Z', this.leadAim(opp, 34), vfx);
        }
      } else if (c.canCast('C') && dist <= K.C.roarRadius + 1) {
        if (this.willCast(cfg.comboChance + 0.3)) cast = this.cast('C', null, vfx);
      } else if (c.canCast('Z') && dist >= 6 && dist <= 22 && c.health.ratio > 0.3 &&
          (!this.underEnemyTower(opp.position) || (cfg.canDive && opp.health.ratio < 0.3))) {
        if (this.willCast()) cast = this.cast('Z', null, vfx);
      } else if (c.canCast('Z') && dist <= 4 && (c.health.ratio < 0.7 || !c.canCast('X'))) {
        // Đánh sát người: lặn né đòn + hồi máu, trồi lên ngay cạnh hất tung (rồi X)
        if (this.willCast()) cast = this.cast('Z', null, vfx);
      } else if (c.canCast('X') && dist <= K.X.dashDistance + K.X.radius - 1.5) {
        if (this.willCast()) cast = this.cast('X', aim, vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- BĂNG TÂM ----------
  // Thả diều giữ cách ~8m bắn giọt nước. Combo: Z vùng băng (chậm) -> X hoa sen đóng băng (ngắm đón đầu)
  // -> C 2 sóng ép khi đối thủ đang bị đóng băng / yếu máu. Bị áp sát: X đóng băng kẻ đuổi.
  fightFrost(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = FROST_SKILLS;
    const keepDist = K.M1.range - 2;
    this.trackOpp(opp);

    const away = new THREE.Vector3(c.position.x - opp.position.x, 0, c.position.z - opp.position.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, c.team === 'red' ? -1 : 1);
    away.normalize();
    this.moveGoal = opp.position.clone().addScaledVector(away, keepDist);
    this.world.clampToBounds?.(this.moveGoal, c.hitRadius);
    this.stopDistance = 1.0;
    this.sprint = dist > K.M1.range + 4;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      // Ngắm đón đầu theo thời gian chờ của chiêu (đối thủ đang bị khống chế thì ngắm thẳng)
      const lead = (t) => {
        const v = this.oppVel;
        const p = opp.position;
        if (!v || opp.isControlled || cfg.comboChance < 0.4) return this.aimAt(p);
        return this.aimAt(new THREE.Vector3(p.x + v.x * t, 0, p.z + v.z * t));
      };
      const inField = (c.fields || []).some(f => horizontalDistance(f.center, opp.position) <= K.Z.radius - 1);
      if (c.canCast('X') && dist <= 8) {
        // Sắp bị áp sát: đóng băng kẻ đuổi (hoa sen nở chậm 0.6s -> phải tung sớm, ngắm đón đầu)
        if (this.willCast()) cast = this.cast('X', lead(K.X.delay), vfx);
      } else if (c.canCast('C') && dist <= K.C.range && (opp.isControlled || opp.isSlowed)) {
        // Đang bị đóng băng / choáng: 2 sóng ép chắc trúng; đang chậm trong vùng băng: khó chạy khỏi sóng
        if (this.willCast(opp.isControlled ? cfg.comboChance : cfg.skillChance)) cast = this.cast('C', opp.isControlled ? opp.position.clone() : lead(K.C.travelTime), vfx);
      } else if (c.canCast('C') && dist <= K.C.range * 0.9 && opp.health.current <= K.C.damage * 1.1) {
        if (this.willCast()) cast = this.cast('C', lead(K.C.travelTime), vfx);
      } else if (c.canCast('Z') && !inField && dist <= K.Z.range + 4) {
        // Vùng băng phủ lên đối thủ (tầm đặt 12m + bán kính 12m: đứng xa vẫn phủ tới)
        if (this.willCast()) cast = this.cast('Z', opp.position.clone(), vfx);
      } else if (c.canCast('X') && dist <= K.X.range + 2 && (opp.isSlowed || opp.isControlled || c.getCooldown('Z') > 3)) {
        // Đối thủ đang chậm trong vùng băng: khó thoát hoa sen
        if (this.willCast(opp.isSlowed ? cfg.comboChance : cfg.skillChance)) cast = this.cast('X', lead(K.X.delay), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- ẢNH SÁT ----------
  // Đánh nhau ở Trăng Khuất (sát thương x1.5), đuổi theo / chạy thì Trăng Tròn (chạy nhanh).
  // Thả diều giữ cách ~8.5m phi tiêu. Z tốc biến + quạt khi đối thủ trong tầm quạt (kết liễu / đuổi kẻ bỏ chạy);
  // X lướt tới xoay vòng khi đối thủ đứng gần chỗ lướt tới.
  fightShadow(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = SHADOW_SKILLS;
    const keepDist = K.M1.range - 2;
    this.trackOpp(opp);

    const away = new THREE.Vector3(c.position.x - opp.position.x, 0, c.position.z - opp.position.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, c.team === 'red' ? -1 : 1);
    away.normalize();
    this.moveGoal = opp.position.clone().addScaledVector(away, keepDist);
    this.world.clampToBounds?.(this.moveGoal, c.hitRadius);
    this.stopDistance = 1.0;
    this.sprint = dist > K.M1.range + 4;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const full = c.isFullMoon;
      const blink = full ? K.Z.blinkFull : K.Z.blinkDark;
      const fan = full ? K.Z.fanLengthFull : K.Z.fanLengthDark;
      const zDmg = K.Z.damagePerWave * K.Z.waves * c.damageMultiplier * 0.8; // phi liên tục: thường trúng ~4/5 loạt
      const oppMelee = opp.kit?.M1?.range === undefined;
      const lethal = opp.health.current <= zDmg * 1.1;
      // Muốn dạng nào: trong tầm đánh thì Trăng Khuất, đối thủ ở xa (đang đuổi) thì Trăng Tròn
      const wantFull = dist > K.M1.range + 4;
      // Lướt theo hướng ngắm -> ngắm ra sau lưng là lùi: X lùi 3.5m, vòng phi tiêu bán kính 5m vẫn trúng kẻ đang áp sát
      const back = c.position.clone().addScaledVector(away, 6);
      if (c.canCast('C') && wantFull !== full && (cfg.comboChance >= 0.4 || Math.random() < 0.5)) {
        cast = this.cast('C', null, vfx);
      } else if (oppMelee && dist <= 4.5 && c.canCast('X')) {
        if (this.willCast()) cast = this.cast('X', back, vfx);
      } else if (oppMelee && dist <= 3.5 && c.health.ratio < 0.5 && c.canCast('Z') && cfg.comboChance >= 0.4) {
        // Nguy: tốc biến Z ra sau thoát thân (quạt bắn ra sau, bỏ sát thương)
        if (this.willCast()) cast = this.cast('Z', back, vfx);
      } else if (c.canCast('Z') && dist >= blink * 0.6 && dist <= blink + fan - 1.5 &&
          // Tốc biến lao vào là tự đưa mặt cho đối thủ: chỉ để kết liễu / đuổi kẻ chạy khỏi tầm phi tiêu
          (lethal || dist > K.M1.range - 0.5 || opp.isControlled) &&
          (!this.underEnemyTower(opp.position) || (cfg.canDive && lethal))) {
        if (this.willCast(lethal ? cfg.comboChance + 0.3 : cfg.skillChance)) cast = this.cast('Z', this.leadAim(opp, 40), vfx);
      } else if (c.canCast('X') && dist <= K.X.dashDistance + K.X.radius + 0.5 && (!oppMelee || opp.health.ratio < 0.4)) {
        // Vòng phi tiêu: lướt tới vừa đủ để vòng chạm đối thủ (từ khoảng cách thả diều vẫn với tới)
        if (this.willCast()) cast = this.cast('X', this.aimAt(opp.position), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- CAMPA ----------
  // Thả diều giữ cách ~9m bắn nốt nhạc. X: úp chuông cứu đồng đội đang bị khống chế / yếu máu, hoặc lên bản thân
  // khi bị áp sát (đẩy lùi + giáp). C: đặt vùng thánh ca sao cho cả mình lẫn đối thủ cùng trong vùng (hồi + giáp
  // cho mình, chậm + mất máu cho địch). Z: sóng âm ngắm đón đầu.
  fightBell(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = BELL_SKILLS;
    const keepDist = K.M1.range - 2;
    this.trackOpp(opp);

    const away = new THREE.Vector3(c.position.x - opp.position.x, 0, c.position.z - opp.position.z);
    if (away.lengthSq() < 0.01) away.set(0, 0, c.team === 'red' ? -1 : 1);
    away.normalize();
    this.moveGoal = opp.position.clone().addScaledVector(away, keepDist);
    this.world.clampToBounds?.(this.moveGoal, c.hitRadius);
    // Không đuổi qua trụ địch còn đứng (đối thủ rút về nhà hồi máu rồi quay lại, mình lọt tầm trụ là chết):
    // dừng ở mép ngoài tầm trụ
    const et = this.world.tower(this.enemyTeam);
    if (et && !et.isDead) {
      const sign = Math.sign(et.position.z) || 1; // trụ địch ở phía z này
      const edge = et.position.z - sign * (TOWER.range + 2);
      if ((this.moveGoal.z - edge) * sign > 0) this.moveGoal.z = edge;
    }
    this.stopDistance = 1.0;
    this.sprint = dist > K.M1.range + 4;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const foes =this.world.units.filter(u => u.isChampion && u.team !== c.team && !u.isDead);
      const threatened = (a) => foes.some(f => horizontalDistance(f.position, a.position) < 8);
      const needy = c.canCast('X') ? this.allyChampions().find(a =>
        horizontalDistance(a.position, c.position) <= K.X.range && threatened(a) && (a.isControlled || a.health.ratio < 0.45)) : null;
      if (needy) {
        if (this.willCast(cfg.comboChance + 0.2)) cast = this.cast('X', needy.position.clone(), vfx);
      } else if (c.canCast('X') && (dist <= K.X.ringRadius + 1 || (c.health.ratio < 0.45 && dist < 9))) {
        if (this.willCast()) cast = this.cast('X', c.position.clone(), vfx);
      } else if (c.canCast('C') && dist <= K.C.range + K.C.radius - 1.5) {
        // Cả 2 cùng trong vùng: đứng gần thì đặt giữa 2 người, xa quá thì đặt lên đối thủ (chỉ gây sát thương)
        let center;
        if (dist <= K.C.radius - 1) center = opp.position.clone();
        else if (dist <= K.C.radius * 2 - 2) center = c.position.clone().lerp(opp.position, 0.5);
        else center = this.aimAt(opp.position);
        if (this.willCast()) cast = this.cast('C', center, vfx);
      } else if (c.canCast('Z') && dist <= K.Z.range + 1) {
        if (this.willCast()) cast = this.cast('Z', this.leadAim(opp, K.Z.speed), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // ---------- KIRRA ----------
  // Áp sát giữ ~4-5m quất roi. Z: thả Nue vồ đón đầu (ghìm chân), đối thủ chạy khỏi tầm roi thì Xích Kéo đuổi theo.
  // X: ưu tiên lúc đối thủ sắp bật / đang dựa vào buff, hoặc khi đã có dấu. C: mở vòng săn khi đứng gần và còn Z / X
  // để dồn dấu (dấu x2); cú vồ cuối hướng về tướng địch gần nhất nên chỉ cần bám theo đối thủ.
  fightHunter(opp, dist, vfx) {
    const c = this.champ;
    const cfg = this.cfg;
    const K = HUNTER_SKILLS;
    this.trackOpp(opp);
    this.moveGoal = opp.position;
    this.stopDistance = K.M1.range - 2.5;
    this.sprint = dist > K.M1.range;

    if (this.skillGap <= 0 && this.reactTimer <= 0) {
      let cast = false;
      const marks = c.marksOn(opp);
      if (c.isRecast('Z')) {
        // Xích Kéo: đối thủ lùi ra khỏi tầm quất thoải mái thì kéo mình tới (cắt đường chạy)
        if (dist > 3.5 && this.willCast(cfg.comboChance + 0.3)) cast = this.cast('Z', opp.position.clone(), vfx);
      } else if (c.canCast('C') && dist <= 10 && (c.canCast('Z') || c.canCast('X') || dist > K.M1.range) && opp.health.ratio > 0.2) {
        if (this.willCast()) cast = this.cast('C', c.position.clone(), vfx);
      } else if (c.canCast('X') && dist <= K.X.length * 0.85 && (opp.isUnstoppable || opp.isUndying || marks >= 1 || opp.health.ratio < 0.4 || c.hunt)) {
        if (this.willCast(cfg.comboChance + 0.2)) cast = this.cast('X', opp.position.clone(), vfx);
      } else if (c.canCast('Z') && dist <= K.Z.range) {
        if (this.willCast()) cast = this.cast('Z', this.leadAim(opp, K.Z.speed), vfx);
      } else if (c.canCast('X') && dist <= K.X.length * 0.85) {
        if (this.willCast()) cast = this.cast('X', opp.position.clone(), vfx);
      }
      if (cast) this.skillGap = randRange(cfg.skillGap);
    }

    if (dist <= this.attackRange(opp)) this.wantPunch = opp;
  }

  // Đang cõng con tin: chạy hết tốc về trụ nhà, vào tầm trụ (hoặc sắp hết thời gian cõng) thì Hoá Đá
  kidnapRun(vfx) {
    const c = this.champ;
    const tower = this.ownTower;
    const home = new THREE.Vector3(0, 0, c.team === 'red' ? -MAP.spawnZ : MAP.spawnZ);
    this.moveGoal = tower ? tower.position : home;
    this.stopDistance = 3;
    this.sprint = true;
    this.wantPunch = null;
    const inTower = !!tower && horizontalDistance(c.position, tower.position) <= TOWER.range - 3;
    if ((inTower || c.runTimer < 0.35) && c.canCast('C')) this.cast('C', null, vfx);
  }

  update(dt, vfx) {
    const c = this.champ;
    if (this.enabled) this.updateShopping(dt); // mua đồ cả lúc đang chờ hồi sinh
    if (!this.enabled || c.isDead) {
      c.applyMovement(new THREE.Vector3(), false, false, dt);
      return;
    }

    if (this.skillGap > 0) this.skillGap -= dt;
    if (this.punchWait > 0) this.punchWait -= dt;
    if (this.engaged && this.reactTimer > 0) this.reactTimer -= dt;
    this.thinkTimer -= dt;
    if (this.thinkTimer <= 0) {
      this.thinkTimer = this.cfg.thinkInterval;
      this.think(vfx);
    }

    // Né chiêu (mỗi khung hình): đang né thì bỏ tụ sáng / đấm, chạy hết tốc ra chỗ an toàn
    this.updateDodge(vfx);
    const dodging = !!this.dodgeGoal;
    if (dodging && this.kind === 'tyrant') c.setGathering(false);

    // Đấm mục tiêu trong tầm (độ khó thấp nghỉ thêm giữa các cú đấm)
    if (!dodging && this.wantPunch && !this.wantPunch.isDead && this.punchWait <= 0 && c.canAct && !c.isBusy && !c.isPunching) {
      c.faceTowards(this.wantPunch.position);
      if (c.punch(vfx, this.world)) this.punchWait = this.cfg.punchDelay;
    }

    // Di chuyển tới đích
    const dir = new THREE.Vector3();
    let has = false;
    const goal = dodging ? this.dodgeGoal : this.moveGoal;
    if (goal) {
      dir.set(goal.x - c.position.x, 0, goal.z - c.position.z);
      const d = dir.length();
      if (d > (dodging ? 0.2 : this.stopDistance)) {
        dir.multiplyScalar(1 / d);
        has = true;
        this.steerAroundObstacles(dir, d);
      }
    }
    c.applyMovement(dir, has, dodging || this.sprint, dt);
  }
}
