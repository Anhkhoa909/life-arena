import * as THREE from 'three';

// ========================================================
// THỬ THÁCH VUA (sự kiện Ngục Linh Hồn, đợt 3, 27/11/2026)
// Mỗi phòng giam có 1 trận đấu với "linh hồn vị vua": bot Khó được tăng sức (máu, sát thương)
// + 1 luật riêng theo vị vua. Thắng: linh hồn được giải thoát (phòng đang mở xong ngay cả 3 nhiệm vụ).
// Thua: vẫn được +1 Linh Hồn Ấn. Vào trận: ?mode=1v1&trial=<số phòng 0..6>.
// ========================================================

export const TRIAL = {
  botHp: 1.3,          // máu bot x1.3
  botDamage: 1.15,     // sát thương bot x1.15
  deathsToLose: 5,     // trận ngắn hơn trận thường (8 mạng)
  loseSeals: 1         // thua vẫn được 1 Linh Hồn Ấn
};

export const TRIALS = [
  { name: 'Gió Bấc', icon: '❄', desc: 'Cứ 8 giây gió bấc thổi qua: bạn bị chậm 35% trong 2,5 giây.', rule: 'blizzard' },
  { name: 'Hạn Hán', icon: '☀', desc: 'Không có gói hồi máu trên sân, bạn hồi máu chậm đi một nửa.', rule: 'drought' },
  { name: 'Mặt Băng', icon: '🧊', desc: 'Sân đóng băng trơn trượt: bạn trượt theo đà, khó đổi hướng.', rule: 'ice' },
  { name: 'Hơi Thở Rừng Già', icon: '🌿', desc: 'Linh hồn vua hồi 2,5% máu mỗi giây khi không bị đánh trong 3 giây.', rule: 'forest' },
  { name: 'Mưa Thiên Thạch', icon: '☄', desc: 'Cứ 4,5 giây một thiên thạch rơi quanh bạn (có vòng đỏ báo trước).', rule: 'meteor' },
  { name: 'Đêm Đen', icon: '🌑', desc: 'Bạn chỉ nhìn thấy trong vòng 13 mét quanh mình.', rule: 'night' },
  { name: 'Đội Kỵ Sĩ Bắc Ire', icon: '🐎', desc: 'Phe linh hồn vua có thêm 2 lính cận chiến mỗi đợt.', rule: 'knights' }
];

export const RULE = {
  blizzard: { every: 8, slow: 0.35, duration: 2.5 },
  drought: { regenCut: 0.5 },
  ice: { grip: 2.2 },                 // càng nhỏ càng trơn (độ bám /giây)
  forest: { idle: 3, healPerSec: 0.025 },
  meteor: { every: 4.5, warn: 1.2, radius: 3.4, damage: 0.09, spread: 3 }, // damage: % máu tối đa của bạn
  night: { radius: 13 },
  knights: { extra: 2 }
};

// Luật Đêm (dùng chung: Đêm Đen của Ngục Linh Hồn & Đêm Săn của Đại Tiệc): chỉ thấy tướng / lính địch trong bán kính quanh mình
export function nightCanSee(me, u) {
  if (!u || u.team === me.team || u.isStructure) return true;
  return Math.hypot(u.position.x - me.position.x, u.position.z - me.position.z) <= RULE.night.radius;
}
// Vòng sáng quanh người chơi trên màn hình (lớp phủ DOM), ngoài vòng tối đen
export function nightScreen(me, camera, el, width, height) {
  if (!el) return;
  const c = me.position;
  const p = new THREE.Vector3(c.x, 1.5, c.z).project(camera);
  const q = new THREE.Vector3(c.x + RULE.night.radius, 1.5, c.z).project(camera);
  const x = (p.x * 0.5 + 0.5) * width, y = (-p.y * 0.5 + 0.5) * height;
  const r = Math.abs((q.x - p.x) * 0.5 * width);
  el.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(2,2,10,0) ${r * 0.55}px, rgba(2,2,10,0.55) ${r * 0.85}px, rgba(2,2,10,0.96) ${r * 1.05}px)`;
}

// Áp dụng luật trong trận. ctx: { scene, world, character, enemy, spawner, healthPacks, vfx, ui }
// ui: { announce(text, color), frost(on), heal(unit, amount), shake(n) }
export class TrialRules {
  constructor(room, ctx) {
    this.room = room;
    this.trial = TRIALS[room];
    this.rule = this.trial.rule;
    this.ctx = ctx;
    this.time = 0;
    this.timer = 0;
    this.lastEnemyHit = 0;
    this.healAcc = 0;
    this.meteors = [];
    this.vel = new THREE.Vector3();
    this.p0 = new THREE.Vector3();
    this.buffBot();
    if (this.rule === 'drought') { this.dryUp(); ctx.character.health.regenMult = 1 - RULE.drought.regenCut; }
    if (this.rule === 'knights') this.addKnights();
  }

  // Linh hồn vua: máu & sát thương cao hơn bot Khó thường
  buffBot() {
    const e = this.ctx.enemy;
    if (!e) return;
    e.powerMult = TRIAL.botDamage;
    e.baseMaxHp = Math.round(e.baseMaxHp * TRIAL.botHp);
    e.applyItems?.();
    e.health.current = e.health.max;
  }

  dryUp() {
    const hp = this.ctx.healthPacks;
    if (!hp) return;
    for (const p of hp.packs) { hp.setAvailable(p, false); p.timer = Infinity; }
  }

  addKnights() {
    const sp = this.ctx.spawner;
    if (!sp) return;
    const orig = sp.spawnWave.bind(sp);
    sp.spawnWave = () => {
      orig();
      for (let i = 0; i < RULE.knights.extra; i++) sp.queue.push({ team: this.ctx.enemy.team, type: 'melee', delay: 1.6 + i * 0.6 });
    };
  }

  onDamage(target) {
    if (target === this.ctx.enemy) this.lastEnemyHit = this.time;
  }

  // Night: tướng địch ngoài tầm nhìn bị ẩn
  canSee(u) {
    return this.rule !== 'night' || nightCanSee(this.ctx.character, u);
  }

  // Trước khi người chơi di chuyển (Mặt Băng: nhớ vị trí cũ)
  beforeStep() {
    if (this.rule === 'ice') this.p0.copy(this.ctx.character.position);
  }

  // Sau khi mô phỏng 1 bước
  afterStep(dt) {
    const { character: c, enemy: e } = this.ctx;
    this.time += dt;
    switch (this.rule) {
      case 'blizzard': {
        this.timer += dt;
        if (this.timer >= RULE.blizzard.every) {
          this.timer = 0;
          if (!c.isDead) c.applySlow(RULE.blizzard.slow, RULE.blizzard.duration);
          this.ctx.ui?.announce?.('❄ GIÓ BẤC THỔI QUA!', '#bfe8ff');
          this.ctx.ui?.frost?.(true);
          this.frostOff = RULE.blizzard.duration;
        }
        if (this.frostOff > 0 && (this.frostOff -= dt) <= 0) this.ctx.ui?.frost?.(false);
        break;
      }
      case 'ice': {
        // Trượt theo đà: vận tốc thật đuổi dần theo vận tốc muốn đi. Lướt / nhảy / bị kéo thì bỏ qua.
        if (c.isDead || c.isDashing || c.isLeaping || c.carriedBy || c.status?.isControlled) { this.vel.set(0, 0, 0); break; }
        const want = new THREE.Vector3(c.position.x - this.p0.x, 0, c.position.z - this.p0.z).divideScalar(Math.max(dt, 1e-4));
        if (want.length() > 40) { this.vel.copy(want); break; } // dịch chuyển tức thời (tốc biến): không trượt
        this.vel.lerp(want, Math.min(1, RULE.ice.grip * dt));
        c.position.x = this.p0.x + this.vel.x * dt;
        c.position.z = this.p0.z + this.vel.z * dt;
        this.ctx.world.clampToBounds?.(c.position, c.hitRadius);
        break;
      }
      case 'forest': {
        if (!e || e.isDead || e.health.current >= e.health.max || this.time - this.lastEnemyHit < RULE.forest.idle) { this.healAcc = 0; break; }
        const amount = e.health.max * RULE.forest.healPerSec * dt;
        e.health.current = Math.min(e.health.max, e.health.current + amount);
        this.healAcc += amount;
        if (this.healAcc >= e.health.max * 0.05) { this.ctx.ui?.heal?.(e, Math.round(this.healAcc)); this.healAcc = 0; }
        break;
      }
      case 'meteor': {
        this.timer += dt;
        if (this.timer >= RULE.meteor.every && !c.isDead) { this.timer = 0; this.dropMeteor(); }
        this.updateMeteors(dt);
        break;
      }
    }
  }

  dropMeteor() {
    const { scene, character: c } = this.ctx;
    const R = RULE.meteor;
    const a = Math.random() * Math.PI * 2, r = Math.random() * R.spread;
    const pos = new THREE.Vector3(c.position.x + Math.sin(a) * r, 0, c.position.z + Math.cos(a) * r);
    const ring = new THREE.Mesh(new THREE.RingGeometry(R.radius - 0.15, R.radius, 48),
      new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(R.radius, 48),
      new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
    for (const m of [ring, fill]) { m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.08, pos.z); scene.add(m); }
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0),
      new THREE.MeshStandardMaterial({ color: 0x5a3020, emissive: 0xff4a10, emissiveIntensity: 0.8, flatShading: true }));
    rock.visible = false;
    scene.add(rock);
    this.meteors.push({ pos, ring, fill, rock, t: 0 });
  }

  updateMeteors(dt) {
    const R = RULE.meteor;
    const { scene, character: c, vfx } = this.ctx;
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.t += dt;
      const k = Math.min(1, m.t / R.warn);
      m.fill.scale.setScalar(Math.max(0.01, k));
      m.ring.material.opacity = 0.5 + 0.4 * Math.sin(m.t * 20);
      // Thiên thạch lao xuống trong 0,45 giây cuối
      const fall = (m.t - (R.warn - 0.45)) / 0.45;
      if (fall > 0) {
        m.rock.visible = true;
        m.rock.position.set(m.pos.x + (1 - fall) * 6, 0.6 + (1 - fall) * 22, m.pos.z - (1 - fall) * 4);
        m.rock.rotation.x += dt * 8;
      }
      if (m.t >= R.warn) {
        if (!c.isDead && Math.hypot(c.position.x - m.pos.x, c.position.z - m.pos.z) <= R.radius + (c.hitRadius ?? 0.8)) {
          c.takeDamage(Math.round(c.health.max * R.damage), 'skill', null);
        }
        vfx?.spawnSlamImpact?.(m.pos.clone(), R.radius);
        this.ctx.ui?.shake?.(0.25);
        for (const o of [m.ring, m.fill, m.rock]) { scene.remove(o); o.geometry.dispose(); o.material.dispose(); }
        this.meteors.splice(i, 1);
      }
    }
  }

  // Đêm Đen: vòng sáng quanh người chơi trên màn hình (lớp phủ DOM)
  updateScreen(camera, el, width, height) {
    if (this.rule === 'night') nightScreen(this.ctx.character, camera, el, width, height);
  }
}
