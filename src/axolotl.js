import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { AXOLOTL_SKILLS, AXOLOTL_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace, addBoots } from './modelParts.js';
import { circleHazard } from './hazards.js';

// ========================================================
// TƯỚNG 11: HẮC GIÔNG · MẶC TRIỀU HUYẾT NHÃN - kỳ giông (axolotl) đen mắt đỏ (ý tưởng của người dùng)
//  Nội tại Tái Sinh   : đang lặn hoặc đứng trên vệt mực của mình thì hồi máu
//  Z - Lặn Mực        : chìm xuống đất (không bị chọn làm mục tiêu), chạy nhanh, nhả vệt mực làm chậm;
//                       trồi lên tạo gợn sóng đỏ gây sát thương + hất nhẹ
//  X - Xoáy Vĩ Huyết Luân: lao lên rồi xoáy vòng vòng lớn (vẫn đi được); đang lặn thì trồi lên ngay rồi lao
//  C - Huyết Triều    : xoáy nước đỏ kéo dần kẻ địch vào tâm, rồi kỳ giông khổng lồ ngoi lên đớp
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

const AXO_PALETTES = {
  blue: { torso: 0x17171d, legs: 0x101015, accent: 0x3fa9ff, accentEmissive: 0x0a2a55, skin: 0x1d1d26 },
  red: { torso: 0x17171d, legs: 0x101015, accent: 0xff3b3b, accentEmissive: 0x550a0a, skin: 0x1d1d26 }
};

const BLOOD = 0xff2a44;      // gợn sóng / mắt đỏ
const BLOOD_DARK = 0x8a0a1e;
const INK = 0x07070c;        // mực đen
const INK_EDGE = 0x3a0612;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
const circleGeo = new THREE.CircleGeometry(1, 36);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const torusGeo = new THREE.TorusGeometry(1, 0.06, 6, 48);
const SHARED = new Set([boxGeo, ringGeo, circleGeo, sphereGeo, torusGeo]);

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

const flat = (m, y) => { m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };

export class BlackAxolotl extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Hắc Giông',
      ...opts,
      kit: AXOLOTL_SKILLS,
      stats: AXOLOTL_STATS,
      championId: 'axolotl',
      palette: AXO_PALETTES[team] || AXO_PALETTES.blue
    });
    this.submergeTimer = 0;     // > 0: đang lặn dưới đất
    this.inkTimer = 0;
    this.rippleCd = 0;
    this.inks = [];             // vũng mực: { pos, timer, mesh }
    this.xDash = null;          // { timer, start, end }
    this.spinTimer = 0;         // > 0: đang xoáy vòng
    this.spinTick = 0;
    this.spinAngle = 0;
    this.tides = [];            // Huyết Triều: { center, timer, slammed, group, swirl, beast }
    this.effects = [];
    this.healAcc = 0;           // hồi máu cộng dồn -> hiện số mỗi giây
    this.healShowCd = 1;
    this.sinkY = 0;             // mô hình chìm xuống khi lặn
    this.onHeal = null;         // main.js gắn để hiện số hồi máu
  }

  // ---------- MÔ HÌNH: kỳ giông đen, đầu bè, mắt đỏ phát sáng, 3 cặp mang đỏ, đuôi có vây ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;
    const skinMat = stdMat(this, P.skin, { roughness: 0.3, metalness: 0.15 });
    const bellyMat = stdMat(this, 0x2c2a36, { roughness: 0.5 });
    const gillMat = stdMat(this, 0x5a0a18, { roughness: 0.4, emissive: 0x3a0510 });
    const gillTipMat = new THREE.MeshStandardMaterial({ color: BLOOD, emissive: BLOOD, emissiveIntensity: 0.7 });
    const finMat = stdMat(this, 0x24222c, { roughness: 0.4 });
    const bandMat = stdMat(this, P.accent, { emissive: P.accentEmissive, roughness: 0.3 });
    this.materials.push(gillTipMat);

    // Đầu bè ngang của kỳ giông (phủ lên đầu vuông), mắt đỏ phát sáng, miệng cười rộng
    box(this.head, skinMat, 1.75, 0.95, 1.45, 0, -0.08, 0.02);
    addFace(this, this.head, { eyeGlow: BLOOD, mouth: 0x6a2a3a, brow: P.skin, mood: 'calm' });
    for (const s of [-1, 1]) {
      // Mắt to lồi hai bên đầu
      const eyeMat = new THREE.MeshStandardMaterial({ color: BLOOD, emissive: BLOOD, emissiveIntensity: 1.0 });
      this.materials.push(eyeMat);
      box(this.head, eyeMat, 0.26, 0.26, 0.2, s * 0.62, 0.12, 0.72);
      box(this.head, solidMat(0x000000), 0.1, 0.16, 0.04, s * 0.62, 0.12, 0.83);
    }
    box(this.head, solidMat(0x5a1a28), 1.0, 0.05, 0.04, 0, -0.33, 0.76); // miệng cười rộng
    // 3 cặp mang dựng ra sau, mỗi nhánh có lông tơ, đầu mang đỏ sáng
    this.gills = [];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const g = new THREE.Group();
        g.position.set(s * 0.88, 0.3 - i * 0.28, -0.15);
        g.rotation.z = s * (-0.9 + i * 0.45);
        g.rotation.y = s * 0.35;
        part(g, gillMat, 0.12, 0.9, 0.12, 0, 0.45, 0);
        for (let k = 0; k < 3; k++) {
          const f = part(g, gillMat, 0.32, 0.06, 0.06, s * 0.08, 0.3 + k * 0.22, 0);
          f.rotation.z = s * 0.5;
        }
        part(g, gillTipMat, 0.18, 0.18, 0.18, 0, 0.92, 0);
        this.head.add(g);
        this.gills.push(g);
      }
    }

    // Bụng sẫm nhạt hơn, vệt đỏ dọc sống lưng, dải màu phe ở cổ tay
    box(this.torso, bellyMat, 1.5, 1.6, 0.06, 0, -0.1, 0.52);
    for (let i = 0; i < 4; i++) box(this.torso, gillTipMat, 0.16, 0.16, 0.1, 0, 0.75 - i * 0.45, -0.53);
    for (const arm of [this.leftArm, this.rightArm]) box(arm, bandMat, 1.08, 0.18, 1.08, 0, -0.45, 0);
    addBoots(this, finMat);

    // Đuôi: các đốt nhỏ dần + vây lưng mỏng viền đỏ (đong đưa trong updateAnimations)
    this.tail = new THREE.Group();
    this.tail.position.set(0, -0.8, -0.5);
    this.torso.add(this.tail);
    this.tailSegs = [];
    let parent = this.tail;
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Group();
      seg.position.z = i === 0 ? 0 : -0.62;
      const sz = 0.75 - i * 0.12;
      part(seg, skinMat, sz, sz, 0.7, 0, 0, -0.3);
      const fin = part(seg, finMat, 0.06, sz * 0.9 + 0.25, 0.7, 0, sz * 0.5 + 0.1, -0.3);
      fin.material = finMat;
      part(seg, gillTipMat, 0.07, 0.07, 0.7, 0, sz + 0.25, -0.3);
      parent.add(seg);
      this.tailSegs.push(seg);
      parent = seg;
    }
    this.tail.rotation.x = 0.35;

    // Đôi mắt đỏ nổi trên mặt đất khi lặn (thuộc group -> phe địch không thấy vì cả group bị ẩn)
    this.lurkEyes = new THREE.Group();
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(sphereGeo, glowMat(BLOOD, 0.95));
      e.scale.set(0.22, 0.16, 0.22);
      e.position.set(s * 0.45, 0.25, 0.6);
      this.lurkEyes.add(e);
    }
    this.lurkEyes.visible = false;
    this.group.add(this.lurkEyes);

    // Vòng xoáy đỏ quanh người khi xoáy (X)
    this.spinRing = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(torusGeo, glowMat(i === 1 ? 0xff7a8c : BLOOD, 0.75));
      r.rotation.x = Math.PI / 2;
      r.position.y = 1.2 + i * 1.1;
      r.scale.setScalar(AXOLOTL_SKILLS.X.radius * (0.75 + i * 0.12));
      this.spinRing.add(r);
    }
    this.spinRing.visible = false;
    this.group.add(this.spinRing);
  }

  // ---------- TRẠNG THÁI ----------
  get isSubmerged() {
    return this.submergeTimer > 0 && !this.isDead;
  }

  get isUntargetable() {
    return this.isSubmerged;
  }

  get isSpinning() {
    return this.spinTimer > 0 && !this.isDead;
  }

  // Lặn: x2.5 tốc ĐI BỘ (chạy nước rút không cộng thêm) · Xoáy: chậm lại một chút
  get moveSpeedMultiplier() {
    if (this.isSubmerged) {
      return AXOLOTL_SKILLS.Z.speedMultiplier * this.walkSpeed / (this.isSprinting ? this.sprintSpeed : this.walkSpeed);
    }
    if (this.isSpinning) return AXOLOTL_SKILLS.X.spinSpeedFactor;
    return 1;
  }

  get ignoreCollision() {
    return super.ignoreCollision || this.isSubmerged;
  }

  get isBusy() {
    return super.isBusy || !!this.xDash;
  }

  // Đang lặn chỉ dùng được X (trồi lên lao xoáy)
  canCast(key) {
    if (this.replaying) return true;
    if (this.isSubmerged && key !== 'X') return false;
    return super.canCast(key);
  }

  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castDive(vfx, camera);
    if (key === 'X') return this.castSpin(aimPoint, vfx, targets, camera);
    if (key === 'C') return this.castTide(aimPoint, vfx, camera);
    return false;
  }

  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  cancelActions() {
    super.cancelActions();
    this.xDash = null;
    this.spinTimer = 0;
  }

  die(killer = null) {
    super.die(killer);
    this.resetState();
  }

  respawn() {
    super.respawn();
    this.resetState();
  }

  resetState() {
    this.submergeTimer = 0;
    this.xDash = null;
    this.spinTimer = 0;
    this.sinkY = 0;
    if (this.root) this.root.position.y = 0;
  }

  // Không đánh thường khi đang lặn / đang lao
  punch(vfx, targets) {
    if (this.isSubmerged || this.xDash) return false;
    return super.punch(vfx, targets);
  }

  // ---------- Z: LẶN MỰC ----------
  castDive(vfx, camera) {
    if (!this.beginCast('Z')) return false;
    this.submergeTimer = AXOLOTL_SKILLS.Z.duration;
    this.spinTimer = 0;
    this.inkTimer = 0;
    this.rippleCd = 0;
    this.spawnSplash(this.position.clone(), 2.4);
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.08);
    return true;
  }

  // Trồi lên: gợn sóng đỏ gây sát thương + hất nhẹ (máy khách chỉ vẽ)
  surface(targets = this.world) {
    if (this.submergeTimer <= 0) return;
    this.submergeTimer = 0;
    const cfg = AXOLOTL_SKILLS.Z;
    const pos = this.position.clone().setY(0);
    this.spawnRipple(pos, cfg.surfaceRadius, 0.55, BLOOD);
    this.spawnSplash(pos, 2.8);
    soundFX.playEarthStomp();
    if (this.isPuppet || this.isDead) return;
    for (const t of this.getSkillTargets(targets)) {
      if (t.isStructure) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(pos, t.position) > cfg.surfaceRadius + r) continue;
      t.takeDamage(Math.round(cfg.surfaceDamage * this.damageMultiplier), 'skill', this);
      if (!t.isDead) t.knockup?.(cfg.surfaceKnockup, cfg.surfaceStun);
    }
  }

  // ---------- X: XOÁY VĨ HUYẾT LUÂN ----------
  castSpin(aim, vfx, targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = AXOLOTL_SKILLS.X;
    if (this.isSubmerged) this.surface(targets); // đang lặn: trồi lên (có gợn sóng) rồi lao
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    const start = this.position.clone().setY(0);
    const end = start.clone().addScaledVector(dir, this.isMobilityLocked ? 0 : cfg.dashDistance);
    this.world?.clampToBounds(end, this.hitRadius);
    this.xDash = { timer: 0, start, end };
    this.spinTimer = 0;
    soundFX.playDash();
    camera?.addShake?.(0.1);
    return true;
  }

  updateSpin(dt, targets, camera) {
    const cfg = AXOLOTL_SKILLS.X;
    if (this.xDash) {
      const d = this.xDash;
      d.timer += dt;
      const k = Math.min(1, d.timer / cfg.dashTime);
      this.position.lerpVectors(d.start, d.end, k);
      this.position.y = Math.sin(k * Math.PI) * 1.6; // "lao lên"
      if (Math.random() < 0.7) this.spawnInkDrop(this.position.clone().setY(1.5));
      if (k >= 1) {
        this.xDash = null;
        this.position.y = 0;
        this.spinTimer = cfg.spinTime;
        this.spinTick = 0;
        this.spawnRipple(this.position.clone().setY(0), cfg.radius, 0.35, BLOOD);
      }
      return;
    }
    if (this.spinTimer <= 0) return;
    this.spinTimer = Math.max(0, this.spinTimer - dt);
    this.spinTick -= dt;
    if (this.spinTick <= 0) {
      this.spinTick += cfg.spinTime / cfg.ticks;
      this.spawnRipple(this.position.clone().setY(0), cfg.radius, 0.3, 0xff6070);
      soundFX.playPunchWhoosh();
      if (!this.isPuppet) {
        let hitAny = false;
        for (const t of this.getSkillTargets(targets)) {
          if (t.isStructure) continue;
          const r = t.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(this.position, t.position) > cfg.radius + r) continue;
          t.takeDamage(Math.round(cfg.damagePerTick * this.damageMultiplier), 'skill', this);
          if (!t.isDead) t.applySlow?.(cfg.tickSlow, cfg.tickSlowDuration);
          hitAny = true;
        }
        if (hitAny) { soundFX.playHitImpact(false); camera?.addShake?.(0.08); }
      }
    }
  }

  // ---------- C: HUYẾT TRIỀU ----------
  castTide(aim, vfx, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = AXOLOTL_SKILLS.C;
    const dir = this.forwardTo(aim);
    let dist = aim ? horizontalDistance(this.position, aim) : cfg.range * 0.6;
    dist = Math.min(dist, cfg.range);
    const center = this.position.clone().setY(0).addScaledVector(dir, dist);
    this.world?.clampToBounds(center, 0);
    this.faceTowards(center);
    this.castPoseTimer = 0.35;

    const group = new THREE.Group();
    group.position.set(center.x, 0, center.z);
    const pool = flat(new THREE.Mesh(circleGeo, solidMat(0x2a0410, 0.7)), 0.05);
    pool.scale.setScalar(cfg.radius);
    const swirl = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const arm = flat(new THREE.Mesh(new THREE.RingGeometry(cfg.radius * (0.25 + i * 0.18), cfg.radius * (0.32 + i * 0.18), 40, 1, i, Math.PI * 1.1), glowMat(i % 2 ? BLOOD : 0xff6a80, 0.55)), 0.08 + i * 0.005);
      swirl.add(arm);
    }
    const edge = flat(new THREE.Mesh(ringGeo, glowMat(BLOOD, 0.85)), 0.1);
    edge.scale.setScalar(cfg.radius);
    group.add(pool, swirl, edge);
    this.scene.add(group);
    this.tides.push({ center, timer: 0, slammed: false, group, swirl, beast: null });
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.15);
    return true;
  }

  // Kỳ giông khổng lồ ngoi lên giữa xoáy, há miệng đớp
  buildBeast() {
    const g = new THREE.Group();
    const skin = solidMat(0x15151c, 1);
    const belly = solidMat(0x2c2a36, 1);
    const eye = solidMat(BLOOD, 1);
    const gill = solidMat(0xc0142e, 1);
    part(g, skin, 5.2, 2.6, 4.2, 0, 0, 0);            // đầu bè
    const jaw = part(g, belly, 4.6, 0.9, 3.8, 0, -1.6, 0.3);
    for (const s of [-1, 1]) {
      part(g, eye, 0.8, 0.8, 0.5, s * 1.9, 0.6, 2.0);
      for (let i = 0; i < 3; i++) {
        const st = part(g, gill, 0.35, 2.4, 0.35, s * (2.6 + i * 0.2), 1.4 - i * 0.7, -0.6);
        st.rotation.z = s * (-0.9 + i * 0.4);
      }
    }
    return { group: g, jaw };
  }

  updateTides(dt, targets, camera) {
    const cfg = AXOLOTL_SKILLS.C;
    for (let i = this.tides.length - 1; i >= 0; i--) {
      const td = this.tides[i];
      td.timer += dt;
      td.swirl.rotation.y += dt * (2 + td.timer * 3);
      // Đang xoáy: kéo dần kẻ địch vào tâm (không phải khống chế cứng - vẫn ra đòn được)
      if (!td.slammed && !this.isPuppet) {
        for (const t of this.getSkillTargets(targets)) {
          if (t.isStructure || t.isUnstoppable || t.isDead) continue;
          const r = t.hitRadius ?? CHAMPION.hitRadius;
          const d = horizontalDistance(td.center, t.position);
          if (d > cfg.radius + r || d < 0.3) continue;
          const step = Math.min(d - 0.3, cfg.pullSpeed * dt);
          t.position.x += (td.center.x - t.position.x) / d * step;
          t.position.z += (td.center.z - t.position.z) / d * step;
        }
      }
      if (Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2, rr = Math.random() * cfg.radius;
        this.spawnInkDrop(new THREE.Vector3(td.center.x + Math.sin(a) * rr, 0.3, td.center.z + Math.cos(a) * rr), BLOOD);
      }
      if (!td.slammed && td.timer >= cfg.pullTime) {
        td.slammed = true;
        const b = this.buildBeast();
        b.group.position.set(td.center.x, -3, td.center.z);
        b.group.rotation.y = this.facingAngle + Math.PI;
        this.scene.add(b.group);
        td.beast = b;
        this.spawnRipple(td.center.clone(), cfg.radius + 1, 0.5, BLOOD);
        this.spawnSplash(td.center.clone(), 4.5);
        soundFX.playFierceRoar();
        soundFX.playGroundSlamImpact();
        camera?.addShake?.(0.4);
        if (!this.isPuppet) {
          for (const t of this.getSkillTargets(targets)) {
            if (t.isStructure) continue;
            const r = t.hitRadius ?? CHAMPION.hitRadius;
            if (horizontalDistance(td.center, t.position) > cfg.radius + r) continue;
            t.takeDamage(Math.round(cfg.damage * this.damageMultiplier), 'ult', this);
            if (!t.isDead) t.knockup?.(cfg.knockup, cfg.stun);
          }
        }
      }
      if (td.beast) {
        const k = Math.min(1, (td.timer - cfg.pullTime) / 0.8);
        // Ngoi lên nhanh, há miệng rồi đớp, chìm xuống
        td.beast.group.position.y = -3 + Math.sin(k * Math.PI) * 5.5;
        td.beast.jaw.rotation.x = k < 0.4 ? -k * 1.2 : -0.48 + (k - 0.4) * 1.2;
      }
      const fade = Math.max(0, td.timer - cfg.pullTime) / 0.8;
      td.group.children.forEach(m => { if (m.material) m.material.opacity *= fade > 0 ? 0.92 : 1; });
      td.swirl.children.forEach(m => { m.material.opacity = 0.55 * (1 - fade); });
      if (td.timer >= cfg.pullTime + 0.8) {
        this.scene.remove(td.group);
        disposeTree(td.group);
        if (td.beast) { this.scene.remove(td.beast.group); disposeTree(td.beast.group); }
        this.tides.splice(i, 1);
      }
    }
  }

  // Bot né xoáy Huyết Triều trước khi kỳ giông đớp
  dodgeHazards() {
    const cfg = AXOLOTL_SKILLS.C;
    return this.tides.filter(t => !t.slammed).map(t => circleHazard(t, t.center, cfg.radius, cfg.pullTime - t.timer));
  }

  // ---------- VỆT MỰC & NỘI TẠI ----------
  dropInk(pos) {
    const cfg = AXOLOTL_SKILLS.Z;
    const mesh = new THREE.Group();
    const pool = flat(new THREE.Mesh(circleGeo, solidMat(INK, 0.85)), 0.04 + Math.random() * 0.01);
    pool.scale.setScalar(cfg.inkRadius * (0.85 + Math.random() * 0.3));
    const rim = flat(new THREE.Mesh(ringGeo, solidMat(INK_EDGE, 0.6)), 0.05);
    rim.scale.setScalar(cfg.inkRadius);
    mesh.add(pool, rim);
    mesh.position.set(pos.x, 0, pos.z);
    this.scene.add(mesh);
    this.inks.push({ pos: new THREE.Vector3(pos.x, 0, pos.z), timer: cfg.inkDuration, mesh });
  }

  onOwnInk() {
    const r = AXOLOTL_SKILLS.Z.inkRadius;
    return this.inks.some(k => horizontalDistance(k.pos, this.position) <= r);
  }

  updateInks(dt, targets) {
    const cfg = AXOLOTL_SKILLS.Z;
    for (let i = this.inks.length - 1; i >= 0; i--) {
      const k = this.inks[i];
      k.timer -= dt;
      const a = Math.min(1, k.timer / 0.6);
      k.mesh.children.forEach((m, j) => { m.material.opacity = (j ? 0.6 : 0.85) * a; });
      if (k.timer <= 0) {
        this.scene.remove(k.mesh);
        disposeTree(k.mesh);
        this.inks.splice(i, 1);
      }
    }
    // Kẻ địch đứng trong mực bị chậm (chủ phòng tính)
    if (this.isPuppet || !this.inks.length) return;
    for (const t of this.getSkillTargets(targets)) {
      if (t.isStructure || !t.applySlow) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (this.inks.some(k => horizontalDistance(k.pos, t.position) <= cfg.inkRadius + r * 0.5)) t.applySlow(cfg.inkSlow, 0.3);
    }
  }

  updateRegen(dt) {
    if (this.isPuppet || this.isDead) return;
    if (this.isSubmerged || this.onOwnInk()) {
      const before = this.health.current;
      this.health.restore(this.health.max * AXOLOTL_SKILLS.PASSIVE.regenPerSecond * dt);
      this.healAcc += this.health.current - before;
    }
    this.healShowCd -= dt;
    if (this.healShowCd <= 0) {
      this.healShowCd = 1;
      if (this.healAcc >= 1) this.onHeal?.(Math.round(this.healAcc));
      this.healAcc = 0;
    }
  }

  // ---------- HIỆU ỨNG ----------
  // Gợn sóng đỏ toả ra trên mặt đất
  spawnRipple(pos, radius, duration, color) {
    const rings = [];
    for (let i = 0; i < 3; i++) {
      const r = flat(new THREE.Mesh(ringGeo, glowMat(color, 0.9)), 0.09 + i * 0.004);
      r.position.x = pos.x; r.position.z = pos.z;
      this.scene.add(r);
      rings.push(r);
    }
    this.addEffect(duration, (k) => {
      rings.forEach((r, i) => {
        const kk = Math.min(1, Math.max(0, k * 1.3 - i * 0.15));
        r.scale.setScalar(Math.max(0.01, radius * kk));
        r.material.opacity = 0.9 * (1 - kk);
      });
    }, () => { for (const r of rings) { this.scene.remove(r); r.material.dispose(); } });
  }

  // Bắn tung mực + nước khi lặn xuống / trồi lên
  spawnSplash(pos, size) {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const d = this.makeDrop(i % 3 === 0 ? BLOOD : INK, 0.3 + Math.random() * 0.25);
      d.position.set(pos.x, 0.4, pos.z);
      const vx = Math.sin(a) * size * (0.8 + Math.random() * 0.5), vz = Math.cos(a) * size * (0.8 + Math.random() * 0.5);
      let vy = 6 + Math.random() * 3;
      this.addEffect(0.6, () => {
        d.position.x += vx * 0.016; d.position.z += vz * 0.016;
        d.position.y = Math.max(0.05, d.position.y + vy * 0.016);
        vy -= 0.5;
      }, () => { this.scene.remove(d); d.material.dispose(); });
    }
  }

  makeDrop(color, s) {
    const d = new THREE.Mesh(sphereGeo, color === INK ? solidMat(INK, 0.95) : glowMat(color, 0.9));
    d.scale.setScalar(s);
    this.scene.add(d);
    return d;
  }

  // Giọt mực bay rơi (vệt lao X, xoáy C)
  spawnInkDrop(pos, color = INK) {
    const d = this.makeDrop(color, 0.18 + Math.random() * 0.12);
    d.position.copy(pos);
    this.addEffect(0.4, (k) => {
      d.position.y += 0.03;
      d.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(d); d.material.dispose(); });
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    const cfg = AXOLOTL_SKILLS.Z;
    if (!this.isDead) {
      if (this.submergeTimer > 0) {
        this.submergeTimer -= dt;
        // Nhả mực theo đường đi + gợn sóng đỏ nhỏ (phe địch chỉ thấy dấu này)
        this.inkTimer -= dt;
        if (this.inkTimer <= 0) { this.inkTimer = cfg.inkInterval; this.dropInk(this.position); }
        this.rippleCd -= dt;
        if (this.rippleCd <= 0) { this.rippleCd = 0.22; this.spawnRipple(this.position.clone().setY(0), 2.2, 0.45, BLOOD); }
        if (this.submergeTimer <= 0) { this.submergeTimer = 0.0001; this.surface(targets); }
      }
      this.updateSpin(dt, targets, camera);
      this.updateRegen(dt);
    }
    this.updateInks(dt, targets);
    this.updateTides(dt, targets, camera);

    // Chìm xuống dưới đất khi lặn (chỉ thấy đôi mắt đỏ), trồi lên khi hết
    const sinkGoal = this.isSubmerged ? -7.2 : 0; // đủ sâu để cả mang trên đầu cũng chìm
    this.sinkY += (sinkGoal - this.sinkY) * Math.min(1, dt * (this.isSubmerged ? 14 : 18));
    if (this.lurkEyes) this.lurkEyes.visible = this.isSubmerged;
    if (this.spinRing) {
      this.spinRing.visible = this.isSpinning;
      if (this.isSpinning) this.spinRing.rotation.y -= dt * 14;
    }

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

  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (!this.root) return;
    this.root.position.y = this.sinkY;
    // Xoáy vòng: cả người quay tít, tay dang ra
    if (this.isSpinning || this.xDash) {
      this.spinAngle += dt * 20;
      this.root.rotation.y = this.spinAngle;
      if (this.leftShoulder) this.leftShoulder.rotation.z = -1.3;
      if (this.rightShoulder) this.rightShoulder.rotation.z = 1.3;
      this.armsSpread = true;
    } else if (this.armsSpread) {
      this.armsSpread = false;
      if (this.leftShoulder) this.leftShoulder.rotation.z = 0;
      if (this.rightShoulder) this.rightShoulder.rotation.z = 0;
    }
    // Mang phập phồng, đuôi đong đưa
    const t = this.animTime;
    (this.gills || []).forEach((g, i) => { g.scale.y = 1 + 0.12 * Math.sin(t * 5 + i); });
    (this.tailSegs || []).forEach((s, i) => { s.rotation.y = Math.sin(t * (this.isMoving ? 9 : 3) - i * 0.6) * (0.12 + i * 0.05); });
  }

  // ---------- CHƠI QUA MẠNG ----------
  netExt() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return { sm: r2(this.submergeTimer), sp: r2(this.spinTimer) };
  }

  applyNetExt(ext) {
    const sm = ext.sm ?? 0;
    if (sm <= 0 && this.submergeTimer > 0) this.surface(); // chủ phòng báo đã trồi lên -> vẽ gợn sóng
    else this.submergeTimer = sm;
    if (!this.xDash) this.spinTimer = ext.sp ?? 0;
  }
}
