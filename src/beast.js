import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { BEAST_SKILLS, BEAST_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace, addBoots } from './modelParts.js';
import { lineHazard, shapeHazard } from './hazards.js';

// ========================================================
// TƯỚNG 7: VẠN THÚ · NGỰ LINH PHÁP SƯ (gọi linh thú, ý tưởng người dùng, 2500 máu)
//  Đánh thường - Linh Vũ        : phóng lông vũ tầm xa
//  Z - Kim Bằng Kích            : đại bàng lao thẳng từ sau lưng ra trước, sát thương diện rộng
//                                 + TÊ LIỆT (vẫn đi được, không đánh / không dùng chiêu)
//  X - Lang Nha Táp             : sói lao từ sau lưng lên táp, hất kẻ địch văng ra xa
//  C - Tam Đầu Long Diễm        : 3 đầu hydra trồi lên sau lưng, phóng tia quét từ trái sang phải
//  Nội tại Thú Hồn              : đánh trúng tướng địch thì người đen dần (3 bậc), bậc 3: x1.5 sát thương
// Thú chỉ hiện ra trong lúc tung chiêu rồi tan. Hiệu ứng KHÔNG gắn đèn (tránh khựng hình).
// ========================================================

// Phe Xanh: áo nâu rêu viền tím; phe Đỏ: áo nâu đỏ viền cam. Lông thú trắng xám.
const BEAST_PALETTES = {
  blue: { torso: 0x4a3f5c, legs: 0x2a2433, accent: 0xb98cff, accentEmissive: 0x3d1f6e, skin: 0xf5cd30, fur: 0xd9d4cc },
  red: { torso: 0x5c3a32, legs: 0x33211c, accent: 0xff9a4a, accentEmissive: 0x6e3510, skin: 0xf5cd30, fur: 0xd9d0c4 }
};

const EAGLE_GOLD = 0xffc94a;
const WOLF_BLUE = 0x9fd8ff;
const HYDRA_GREEN = 0x6dff9a;
const BEAM_CORE = 0xeaffe0;
const DARK = new THREE.Color(0x0b0710);

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 40);
const featherGeo = new THREE.OctahedronGeometry(1, 0);
const SHARED = new Set([boxGeo, ringGeo, featherGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

function solidMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
}

function part(parent, mat, w, h, d, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(boxGeo, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function disposeTree(obj) {
  const mats = new Set();
  obj.traverse(o => {
    if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose();
    if (o.material) mats.add(o.material);
  });
  for (const m of mats) m.dispose();
}

// Góc lệch a - b đưa về (-PI, PI]
function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

export class BeastMage extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Vạn Thú',
      ...opts,
      kit: BEAST_SKILLS,
      stats: BEAST_STATS,
      championId: 'beast',
      palette: BEAST_PALETTES[team] || BEAST_PALETTES.blue
    });

    this.feathers = [];     // lông vũ đang bay (đánh thường)
    this.eagles = [];       // đại bàng đang bay (Z)
    this.wolves = [];       // sói đang chạy (X)
    this.hydra = null;      // tia hydra đang phóng (C)
    this.effects = [];      // hiệu ứng tạm: { timer, duration, tick(k), dispose() }
    this.soulStacks = 0;    // nội tại Thú Hồn
    this.soulTimer = 0;
    this.baseColors = null; // màu gốc của vật liệu (để làm tối người theo bậc Thú Hồn)
    this.darkLevel = -1;
  }

  // ---------- MÔ HÌNH: áo choàng da thú, mũ trùm tai sói, khăn lông, gậy gỗ có ngọc linh hồn ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;

    const robeMat = stdMat(this, P.torso, { roughness: 0.85 });
    const furMat = stdMat(this, P.fur, { roughness: 0.95 });
    const hoodMat = stdMat(this, 0x3a3030, { roughness: 0.8 });
    const innerEarMat = stdMat(this, 0xc98b8b, { roughness: 0.9 });
    const accentMat = stdMat(this, P.accent, { emissive: P.accentEmissive, roughness: 0.4 });
    const woodMat = stdMat(this, 0x6b4a2e, { roughness: 0.8 });
    const boneMat = stdMat(this, 0xf1ead8, { roughness: 0.6 });
    const featherMat = stdMat(this, EAGLE_GOLD, { roughness: 0.6 });

    addFace(this, this.head, { eye: 0x2a1f12, brow: 0x3a2a1a, mood: 'proud' });

    // Mũ trùm đầu bằng da sói: phủ đỉnh & sau đầu, 2 tai nhọn
    box(this.head, hoodMat, 1.42, 0.3, 1.42, 0, 0.72, -0.02);
    box(this.head, hoodMat, 1.42, 1.2, 0.3, 0, 0.2, -0.6);
    for (const s of [-1, 1]) {
      box(this.head, hoodMat, 0.18, 1.1, 1.2, s * 0.66, 0.25, -0.05);
      const ear = box(this.head, hoodMat, 0.34, 0.55, 0.16, s * 0.42, 1.08, -0.15);
      ear.rotation.z = s * -0.25;
      const inner = box(this.head, innerEarMat, 0.18, 0.34, 0.04, s * 0.42, 1.04, -0.05);
      inner.rotation.z = s * -0.25;
    }
    box(this.head, hoodMat, 1.42, 0.2, 0.2, 0, 0.62, 0.62); // vành mũ trước trán

    // Áo choàng dài + viền màu phe
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.5, 2.1, 8), robeMat);
    robe.position.y = -1.95;
    robe.castShadow = true;
    this.torso.add(robe);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(1.51, 1.53, 0.16, 8), accentMat);
    hem.position.y = -2.93;
    this.torso.add(hem);

    // Khăn lông thú quanh vai + vòng cổ răng thú
    box(this.torso, furMat, 2.3, 0.45, 1.3, 0, 0.95, 0);
    for (const s of [-1, 1]) box(this.torso, furMat, 0.55, 0.35, 1.25, s * 1.2, 0.85, 0);
    for (let i = -2; i <= 2; i++) {
      const fang = box(this.torso, boneMat, 0.1, 0.28, 0.08, i * 0.22, 0.45 - Math.abs(i) * 0.06, 0.56);
      fang.rotation.z = i * 0.15;
    }
    box(this.torso, accentMat, 2.06, 0.22, 1.06, 0, -0.8, 0); // đai lưng

    // Lông vũ vàng cắm trên vai trái
    for (let i = 0; i < 3; i++) {
      const f = box(this.torso, featherMat, 0.12, 0.8, 0.04, -1.15 + i * 0.12, 1.4, -0.3 - i * 0.08);
      f.rotation.z = 0.35 - i * 0.2;
    }

    // Tay áo rộng
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, robeMat, 1.25, 0.7, 1.25, 0, -0.35, 0);
      box(arm, furMat, 1.27, 0.14, 1.27, 0, -0.68, 0);
    }
    addBoots(this, woodMat);

    // Gậy gỗ trên tay phải, đầu gậy có móng vuốt ôm viên ngọc linh hồn
    const staff = new THREE.Group();
    staff.position.set(0, -1.25, 0.3);
    this.rightArm.add(staff);
    box(staff, woodMat, 0.16, 3.6, 0.16, 0, 0.6, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const claw = box(staff, boneMat, 0.08, 0.5, 0.08, Math.sin(a) * 0.22, 2.55, Math.cos(a) * 0.22);
      claw.rotation.set(Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5);
    }
    const gemMat = new THREE.MeshBasicMaterial({ color: P.accent });
    this.materials.push(gemMat);
    this.staffGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), gemMat);
    this.staffGem.position.y = 2.6;
    staff.add(this.staffGem);

    // Hắc khí bao quanh người khi Thú Hồn đủ bậc
    this.aura = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), solidMat(0x1a0d26, 0));
    this.aura.position.y = 3.0;
    this.aura.scale.setScalar(2.8);
    this.aura.visible = false;
    this.group.add(this.aura);
  }

  // ---------- NỘI TẠI: THÚ HỒN ----------
  get isFullSoul() {
    return this.soulStacks >= BEAST_SKILLS.PASSIVE.maxStacks;
  }

  get damageMultiplier() {
    return this.isFullSoul ? BEAST_SKILLS.PASSIVE.fullMultiplier : 1;
  }

  // Số bậc Thú Hồn hiện ở góc ô chiêu C
  get stackCount() {
    return this.soulStacks;
  }

  get stackSlot() {
    return 'C';
  }

  // Trúng tướng địch (hoặc hình nhân luyện tập): +1 bậc, làm mới thời gian
  onHitEnemy(target) {
    if (this.isPuppet || !target || !(target.isChampion || target.isDummy)) return;
    const P = BEAST_SKILLS.PASSIVE;
    this.soulStacks = Math.min(P.maxStacks, this.soulStacks + 1);
    this.soulTimer = P.duration;
  }

  // Gây sát thương có tính nội tại; trả về lượng máu thực sự trừ được
  strike(target, base, kind) {
    const actual = target.takeDamage(Math.round(base * this.damageMultiplier), kind, this);
    this.onHitEnemy(target);
    return actual;
  }

  // Người tối dần theo bậc (đổi màu vật liệu - không biên dịch lại shader)
  updateDarken() {
    if (!this.baseColors) this.baseColors = this.materials.map(m => m.color ? m.color.clone() : null);
    const level = this.isDead ? 0 : this.soulStacks;
    if (level === this.darkLevel) return;
    this.darkLevel = level;
    const k = level * BEAST_SKILLS.PASSIVE.darkenPerStack;
    this.materials.forEach((m, i) => {
      const base = this.baseColors[i];
      if (base && m.color) m.color.copy(base).lerp(DARK, k);
    });
  }

  // ---------- TIỆN ÍCH ----------
  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castEagle(aimPoint, vfx, camera);
    if (key === 'X') return this.castWolf(aimPoint, vfx, camera);
    if (key === 'C') return this.castHydra(aimPoint, vfx, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  get isBusy() {
    return super.isBusy || !!this.hydra;
  }

  // Bị khống chế: tắt tia hydra đang phóng
  cancelActions() {
    super.cancelActions();
    if (this.hydra) this.cancelHydra();
  }

  die(killer = null) {
    super.die(killer);
    if (this.hydra) this.cancelHydra();
    this.soulStacks = 0;
    this.soulTimer = 0;
  }

  respawn() {
    super.respawn();
    this.soulStacks = 0;
    this.soulTimer = 0;
  }

  // ---------- ĐÁNH THƯỜNG: LINH VŨ ----------
  // Bay thẳng theo hướng nhìn, trúng kẻ địch đầu tiên (kể cả trụ). Hỗ trợ ngắm như Pháp Sư.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = BEAST_SKILLS.M1;

    const dir = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    let best = null;
    let bestAngle = cfg.aimAssist;
    for (const t of this.getAttackTargets(targets)) {
      if (this.world && !this.world.canSee(this.team, t)) continue;
      const to = new THREE.Vector3(t.position.x - this.position.x, 0, t.position.z - this.position.z);
      const d = to.length();
      if (d - (t.hitRadius ?? 1) > cfg.range || d < 0.01) continue;
      const ang = Math.acos(THREE.MathUtils.clamp(dir.dot(to.normalize()), -1, 1));
      if (ang < bestAngle) { bestAngle = ang; best = t; }
    }
    if (best) {
      dir.set(best.position.x - this.position.x, 0, best.position.z - this.position.z).normalize();
      this.faceTowards(best.position);
    }

    const finisher = this.comboIndex === 3;
    const mesh = new THREE.Mesh(featherGeo, new THREE.MeshBasicMaterial({ color: finisher ? EAGLE_GOLD : this.palette.accent }));
    mesh.scale.set(0.16, 0.16, finisher ? 0.95 : 0.7);
    mesh.position.copy(this.position).addScaledVector(dir, 1.2).setY(2.6);
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(mesh);
    this.feathers.push({ mesh, dir, traveled: 0, damage: finisher ? cfg.finisherDamage : cfg.damage, kind: finisher ? 'crit' : 'basic' });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = cfg.interval;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateFeathers(dt, vfx, targets) {
    const cfg = BEAST_SKILLS.M1;
    for (let i = this.feathers.length - 1; i >= 0; i--) {
      const f = this.feathers[i];
      const step = cfg.speed * dt;
      f.mesh.position.addScaledVector(f.dir, step);
      f.traveled += step;
      let done = f.traveled >= cfg.range - 1.2; // bắn ra từ trước mặt 1.2m: tầm tính từ người
      for (const t of this.getAttackTargets(targets)) {
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        if (horizontalDistance(f.mesh.position, t.position) > cfg.hitRadius + r) continue;
        this.strike(t, f.damage, f.kind);
        soundFX.playHitImpact(f.kind === 'crit');
        if (vfx) vfx.spawnHitSparks(f.mesh.position.clone());
        done = true;
        break;
      }
      if (done) {
        this.scene.remove(f.mesh);
        f.mesh.material.dispose();
        this.feathers.splice(i, 1);
      }
    }
  }

  // ---------- Z: KIM BẰNG KÍCH - đại bàng ----------
  buildEagle() {
    const g = new THREE.Group();
    const body = solidMat(0x7a4a1c);
    const gold = solidMat(EAGLE_GOLD);
    const white = solidMat(0xfaf6ea);
    part(g, body, 0.9, 0.7, 2.0, 0, 0, 0);                 // thân
    part(g, white, 0.75, 0.7, 0.7, 0, 0.25, 1.15);         // đầu trắng
    part(g, gold, 0.3, 0.25, 0.55, 0, 0.15, 1.7);          // mỏ vàng
    part(g, body, 0.9, 0.12, 0.8, 0, 0.05, -1.3);          // đuôi
    const wings = [];
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.45, 0.2, 0.1);
      g.add(pivot);
      part(pivot, body, 2.2, 0.1, 1.1, s * 1.1, 0, 0);
      part(pivot, gold, 0.9, 0.11, 1.0, s * 2.4, 0, -0.1); // đầu cánh vàng
      wings.push({ pivot, s });
    }
    // Vệt sáng vàng sau lưng
    const trail = new THREE.Mesh(boxGeo, glowMat(EAGLE_GOLD, 0.35));
    trail.scale.set(BEAST_SKILLS.Z.hitRadius * 2, 0.1, 3);
    trail.position.set(0, -0.6, -2.5);
    g.add(trail);
    return { group: g, wings };
  }

  castEagle(aim, vfx, camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = BEAST_SKILLS.Z;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.2;

    const origin = this.position.clone().addScaledVector(dir, -1.5).setY(0);
    const { group, wings } = this.buildEagle();
    group.rotation.y = Math.atan2(dir.x, dir.z);
    group.position.copy(origin).setY(4.5);
    this.scene.add(group);
    this.eagles.push({ group, wings, dir, origin, traveled: 0, hit: new Set(), time: 0 });

    soundFX.playPullWhoosh();
    soundFX.playDash();
    camera?.addShake?.(0.08);
    return true;
  }

  updateEagles(dt, vfx, targets) {
    const cfg = BEAST_SKILLS.Z;
    const total = cfg.range + 1.5;
    for (let i = this.eagles.length - 1; i >= 0; i--) {
      const e = this.eagles[i];
      e.time += dt;
      e.traveled = Math.min(total, e.traveled + cfg.speed * dt);
      const p = e.origin.clone().addScaledVector(e.dir, e.traveled);
      // Sà xuống thấp khi lướt qua mục tiêu rồi vút lên ở cuối đường bay
      const k = e.traveled / total;
      const dive = Math.sin(Math.min(1, k * 1.6) * Math.PI / 2); // 0 -> 1 trong 60% đầu đường bay
      const climb = Math.max(0, k - 0.8) / 0.2;                  // 20% cuối: vút lên
      e.group.position.set(p.x, 4.5 - 2.2 * dive + 3.0 * climb, p.z);
      for (const w of e.wings) w.pivot.rotation.z = w.s * Math.sin(e.time * 22) * 0.6;

      if (e.traveled >= 1.5) {
        for (const t of this.getSkillTargets(targets)) {
          if (e.hit.has(t) || t.isStructure) continue;
          const r = t.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(p, t.position) > cfg.hitRadius + r) continue;
          e.hit.add(t);
          this.strike(t, cfg.damage, 'skill');
          if (!t.isDead) t.applyParalyze?.(cfg.paralyze);
          if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.8));
          soundFX.playStunChime();
        }
      }
      if (e.traveled >= total) {
        this.scene.remove(e.group);
        disposeTree(e.group);
        this.eagles.splice(i, 1);
      }
    }
  }

  // ---------- X: LANG NHA TÁP - sói ----------
  buildWolf() {
    const g = new THREE.Group();
    const fur = glowMat(WOLF_BLUE, 0.55);
    const core = solidMat(0x2c3e55, 0.85);
    const eye = solidMat(0xffffff);
    part(g, core, 1.1, 1.1, 2.4, 0, 1.6, 0);            // thân
    part(g, fur, 1.3, 1.3, 2.6, 0, 1.65, 0);            // lớp linh khí bao ngoài
    part(g, core, 0.9, 0.9, 1.0, 0, 2.2, 1.5);          // đầu
    part(g, core, 0.55, 0.5, 0.8, 0, 2.0, 2.2);         // mõm
    for (const s of [-1, 1]) {
      part(g, core, 0.22, 0.45, 0.2, s * 0.3, 2.8, 1.35); // tai
      part(g, eye, 0.12, 0.1, 0.05, s * 0.25, 2.35, 2.02);
    }
    const jaw = part(g, core, 0.5, 0.18, 0.75, 0, 1.68, 2.15);
    const legs = [];
    for (const [x, z] of [[-0.4, 0.8], [0.4, 0.8], [-0.4, -0.8], [0.4, -0.8]]) {
      legs.push(part(g, core, 0.3, 1.1, 0.3, x, 0.55, z));
    }
    const tail = part(g, fur, 0.3, 0.3, 1.2, 0, 2.0, -1.6);
    tail.rotation.x = -0.5;
    return { group: g, legs, jaw };
  }

  castWolf(aim, vfx, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = BEAST_SKILLS.X;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.2;

    const origin = this.position.clone().setY(0); // mốc tính tầm (sói xuất phát sau lưng mốc này)
    const { group, legs, jaw } = this.buildWolf();
    group.rotation.y = Math.atan2(dir.x, dir.z);
    group.position.copy(origin).addScaledVector(dir, -cfg.startBehind);
    this.scene.add(group);
    this.wolves.push({ group, legs, jaw, dir, origin, along: -cfg.startBehind, hit: new Set(), time: 0 });

    soundFX.playFierceRoar();
    soundFX.playDash();
    camera?.addShake?.(0.1);
    return true;
  }

  updateWolves(dt, vfx, targets, camera) {
    const cfg = BEAST_SKILLS.X;
    for (let i = this.wolves.length - 1; i >= 0; i--) {
      const w = this.wolves[i];
      w.time += dt;
      w.along = Math.min(cfg.range, w.along + cfg.speed * dt);
      const p = w.origin.clone().addScaledVector(w.dir, w.along);
      w.group.position.set(p.x, Math.abs(Math.sin(w.time * 18)) * 0.4, p.z);
      w.legs.forEach((l, j) => { l.rotation.x = Math.sin(w.time * 24 + (j % 2) * Math.PI) * 0.8; });
      w.jaw.rotation.x = Math.abs(Math.sin(w.time * 16)) * 0.6;

      // Chỉ táp kẻ địch ở phía trước pháp sư (sói chạy ngang qua người mình thì chưa tính)
      if (w.along >= 0) {
        for (const t of this.getSkillTargets(targets)) {
          if (w.hit.has(t) || t.isStructure) continue;
          const r = t.hitRadius ?? CHAMPION.hitRadius;
          const tx = t.position.x - w.origin.x, tz = t.position.z - w.origin.z;
          const tAlong = tx * w.dir.x + tz * w.dir.z;
          if (tAlong < -r || tAlong > w.along + 1.2) continue;
          if (Math.abs(tx * w.dir.z - tz * w.dir.x) > cfg.hitRadius + r) continue;
          w.hit.add(t);
          this.strike(t, cfg.damage, 'skill');
          if (!t.isDead) t.knockback?.(w.dir, cfg.knockback, 4.0);
          if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.6));
          soundFX.playHitImpact(true);
          camera?.addShake?.(0.15);
        }
      }
      if (w.along >= cfg.range) {
        this.spawnPoof(p, WOLF_BLUE);
        this.scene.remove(w.group);
        disposeTree(w.group);
        this.wolves.splice(i, 1);
      }
    }
  }

  // Làn khói tan khi linh thú biến mất
  spawnPoof(pos, color) {
    const ring = new THREE.Mesh(ringGeo, solidMat(color, 0.8));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.1, pos.z);
    this.scene.add(ring);
    this.addEffect(0.35, (k) => {
      ring.scale.setScalar(0.6 + 2.4 * Math.sqrt(k));
      ring.material.opacity = 0.8 * (1 - k);
    }, () => { this.scene.remove(ring); ring.material.dispose(); });
  }

  // ---------- C: TAM ĐẦU LONG DIỄM - 3 đầu hydra quét tia ----------
  // Góc tia thứ i ở thời điểm k (0..1): quét từ TRÁI (facing + nửa góc) sang PHẢI (facing - nửa góc).
  hydraAngle(h, i, k) {
    const cfg = BEAST_SKILLS.C;
    // Đầu 0 bên trái: tia lệch trái nhất; đầu 2 bên phải: tia lệch phải nhất
    return h.baseAngle + cfg.sweepAngle / 2 - k * cfg.sweepAngle + (1 - i) * cfg.headSpread;
  }

  buildHydraHead() {
    const g = new THREE.Group();
    const scale = solidMat(0x1f5a3a);
    const belly = solidMat(0x8fd19e);
    const eye = solidMat(0xfff27a);
    const neck = part(g, scale, 0.8, 4.0, 0.8, 0, 2.0, 0);
    const head = new THREE.Group();
    head.position.y = 4.1;
    g.add(head);
    part(head, scale, 1.1, 0.8, 1.6, 0, 0, 0.4);
    part(head, belly, 0.9, 0.25, 1.3, 0, -0.45, 0.5); // hàm dưới
    for (const s of [-1, 1]) {
      part(head, eye, 0.18, 0.14, 0.1, s * 0.4, 0.25, 1.15);
      const horn = part(head, belly, 0.12, 0.6, 0.12, s * 0.35, 0.55, -0.1);
      horn.rotation.x = -0.6;
    }
    return { group: g, head, neck };
  }

  castHydra(aim, vfx, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = BEAST_SKILLS.C;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    const baseAngle = Math.atan2(dir.x, dir.z);
    // Bên TRÁI của hướng nhìn (bên phải = hướng nhìn × trục lên = (-dir.z, 0, dir.x))
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    const pos = this.position.clone().setY(0);

    // Vệt báo hình quạt trên mặt đất
    const tele = new THREE.Group();
    tele.position.set(pos.x, 0.06, pos.z);
    tele.rotation.y = baseAngle;
    const fan = new THREE.Mesh(
      new THREE.CircleGeometry(cfg.length, 40, -Math.PI / 2 - cfg.sweepAngle / 2, cfg.sweepAngle),
      solidMat(HYDRA_GREEN, 0.18)
    );
    fan.rotation.x = -Math.PI / 2;
    tele.add(fan);
    this.scene.add(tele);

    // 3 đầu hydra trồi lên sau lưng: trái - giữa - phải
    const heads = [];
    for (let i = 0; i < 3; i++) {
      const h = this.buildHydraHead();
      const at = pos.clone().addScaledVector(side, (1 - i) * 2.0).addScaledVector(dir, -1.2 - (i === 1 ? 0.6 : 0));
      h.group.position.set(at.x, -4, at.z);
      h.group.rotation.y = baseAngle;
      this.scene.add(h.group);
      const beam = new THREE.Group();
      const core = new THREE.Mesh(boxGeo, solidMat(BEAM_CORE, 0.95));
      core.scale.set(cfg.beamHalfWidth * 0.9, 0.5, cfg.length);
      core.position.z = cfg.length / 2;
      const glow = new THREE.Mesh(boxGeo, glowMat(HYDRA_GREEN, 0.5));
      glow.scale.set(cfg.beamHalfWidth * 2, 1.0, cfg.length);
      glow.position.z = cfg.length / 2;
      beam.add(core, glow);
      beam.position.set(at.x, 2.6, at.z);
      beam.visible = false;
      this.scene.add(beam);
      heads.push({ ...h, at, beam, hit: new Set(), prevAngle: null });
    }

    this.hydra = { timer: 0, baseAngle, pos, tele, fan, heads, fired: false };
    this.castPoseTimer = cfg.windup + cfg.sweepTime + 0.05;
    soundFX.playFierceRoar();
    soundFX.playEarthStomp();
    camera?.addShake?.(0.2);
    return true;
  }

  cancelHydra() {
    const h = this.hydra;
    if (!h) return;
    this.hydra = null;
    this.scene.remove(h.tele);
    disposeTree(h.tele);
    for (const hd of h.heads) {
      this.scene.remove(hd.group);
      this.scene.remove(hd.beam);
      disposeTree(hd.group);
      disposeTree(hd.beam);
      this.spawnPoof(hd.at, HYDRA_GREEN);
    }
    this.castPoseTimer = 0;
  }

  updateHydra(dt, vfx, targets, camera) {
    const h = this.hydra;
    if (!h) return;
    const cfg = BEAST_SKILLS.C;
    if (!this.canAct && !this.isPuppet) { this.cancelHydra(); return; }
    h.timer += dt;

    // Trồi lên
    const rise = Math.min(1, h.timer / cfg.windup);
    for (const hd of h.heads) hd.group.position.y = -4 + 4 * (1 - (1 - rise) * (1 - rise));
    h.fan.material.opacity = h.timer < cfg.windup ? 0.12 + 0.12 * Math.abs(Math.sin(h.timer * 14)) : 0.1;

    if (h.timer < cfg.windup) {
      // Đầu hydra ngoảnh về góc bắt đầu quét
      h.heads.forEach((hd, i) => { hd.group.rotation.y = this.hydraAngle(h, i, 0); });
      return;
    }

    const k = Math.min(1, (h.timer - cfg.windup) / cfg.sweepTime);
    if (!h.fired) { h.fired = true; camera?.addShake?.(0.3); soundFX.playGroundSlamImpact(); }
    h.heads.forEach((hd, i) => {
      const ang = this.hydraAngle(h, i, k);
      hd.group.rotation.y = ang;
      hd.head.rotation.x = 0.35;
      hd.beam.visible = true;
      hd.beam.rotation.y = ang;
      hd.beam.children[1].material.opacity = 0.4 + 0.2 * Math.sin(h.timer * 40);
      // Quét: mục tiêu nằm giữa góc khung trước và góc hiện tại (cộng bề rộng tia) thì trúng
      const prev = hd.prevAngle ?? this.hydraAngle(h, i, 0);
      hd.prevAngle = ang;
      for (const t of this.getSkillTargets(targets)) {
        if (hd.hit.has(t) || t.isStructure) continue;
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        const dx = t.position.x - hd.at.x, dz = t.position.z - hd.at.z;
        const dist = Math.hypot(dx, dz);
        if (dist > cfg.length + r) continue;
        const tol = dist > 0.01 ? Math.atan((cfg.beamHalfWidth + r) / dist) : Math.PI;
        const rel = wrapAngle(Math.atan2(dx, dz) - ang); // > 0: mục tiêu nằm bên trái tia hiện tại
        const swept = wrapAngle(prev - ang);              // tia đã quét qua (từ trái sang) bao nhiêu
        if (rel < -tol || rel > swept + tol) continue;
        hd.hit.add(t);
        this.strike(t, cfg.damage, 'ult');
        if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.6));
        soundFX.playHitImpact(true);
      }
    });

    if (k >= 1) this.cancelHydra();
  }

  // Bot né tia hydra: vùng quạt còn chưa quét qua (vệt báo - phản xạ như người)
  dodgeHazards() {
    const list = [];
    const Z = BEAST_SKILLS.Z;
    const X = BEAST_SKILLS.X;
    for (const e of this.eagles) {
      const p = e.origin.clone().addScaledVector(e.dir, e.traveled);
      list.push(lineHazard(e, p, e.dir, Z.range + 1.5 - e.traveled, Z.hitRadius, Z.speed));
    }
    for (const w of this.wolves) {
      const p = w.origin.clone().addScaledVector(w.dir, w.along);
      list.push(lineHazard(w, p, w.dir, X.range - w.along, X.hitRadius, X.speed));
    }
    const h = this.hydra;
    if (h) {
      const cfg = BEAST_SKILLS.C;
      const left = h.baseAngle + cfg.sweepAngle / 2 + cfg.headSpread;
      const right = h.baseAngle - cfg.sweepAngle / 2 - cfg.headSpread;
      const hits = (pos, r) => {
        const dx = pos.x - h.pos.x, dz = pos.z - h.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > cfg.length + r + 2) return false;
        const a = Math.atan2(dx, dz);
        return wrapAngle(a - right) >= -0.15 && wrapAngle(left - a) >= -0.15;
      };
      const time = Math.max(0, cfg.windup - h.timer);
      list.push(shapeHazard(h, hits, time, true));
    }
    return list;
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    if (this.soulTimer > 0) {
      this.soulTimer = Math.max(0, this.soulTimer - dt);
      if (this.soulTimer <= 0) this.soulStacks = 0;
    }
    this.updateDarken();
    if (this.aura) {
      const on = this.isFullSoul && !this.isDead;
      this.aura.visible = on;
      if (on) {
        const pulse = 0.75 + 0.25 * Math.sin(this.animTime * 7);
        this.aura.material.opacity = 0.28 * pulse;
        this.aura.scale.setScalar(2.6 + 0.3 * pulse);
      }
    }
    if (this.staffGem) {
      this.staffGem.rotation.y += dt * 2;
      this.staffGem.scale.setScalar(1 + 0.25 * this.soulStacks + 0.1 * Math.sin(this.animTime * 5));
    }

    this.updateFeathers(dt, vfx, targets);
    this.updateEagles(dt, vfx, targets);
    this.updateWolves(dt, vfx, targets, camera);
    this.updateHydra(dt, vfx, targets, camera);

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.timer += dt;
      const k = Math.min(1, e.timer / e.duration);
      e.tick(k);
      if (k >= 1) {
        e.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  // ---------- TƯ THẾ: giơ gậy khi gọi hydra ----------
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (this.hydra) {
      const k = Math.min(1, 15 * dt);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.6, k);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -1.2, k);
    }
  }

  // ---------- CHƠI QUA MẠNG ----------
  netExt() {
    return { ss: this.soulStacks, st: Math.round(this.soulTimer * 100) / 100 };
  }

  applyNetExt(ext) {
    this.soulStacks = ext.ss ?? 0;
    this.soulTimer = ext.st ?? 0;
  }
}
