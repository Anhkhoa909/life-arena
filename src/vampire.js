import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { VAMPIRE_SKILLS, VAMPIRE_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { itemHit } from './economy.js';
import { box, stdMat, addFace, addBoots, addCuffs } from './modelParts.js';
import { makeChessQueen } from './skins.js';

// ========================================================
// TƯỚNG 6: HẤP HUYẾT MA QUÂN (ma cà rồng, sát thủ cận chiến, 1900 máu)
//  Z - Huyết Ảnh Phệ      : tốc biến tới chỗ ngắm, cắn kẻ địch ở đó, hồi 90% lượng máu đã cắn.
//                           Đang Huyết Cuồng thì gặm liền 2 lần. Có Huyết Ấn thì tự khoá vào mục tiêu.
//  X - Nhiếp Hồn Huyết Đồng: choáng kẻ địch quanh người, vào Huyết Cuồng; trong lúc đó X thành
//                           Huyết Ảnh Bộ (tốc biến, 3 lần)
//  C - Huyết Ấn Toả Hồn   : đóng ấn lên 1 kẻ địch: tăng sát thương lên nó, khoá chiêu di chuyển của nó
//  Nội tại Huyết Khát     : mỗi lần gặm +1 tầng sát thương
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

// Phe Xanh: áo tím than viền tím; phe Đỏ: áo đen viền đỏ máu. Da trắng bệch.
const VAMPIRE_PALETTES = {
  blue: { torso: 0x2b2140, legs: 0x16121f, accent: 0xb36bff, accentEmissive: 0x3a1066, skin: 0xe9e1ea, lining: 0x4a1d8a },
  red: { torso: 0x2a0c12, legs: 0x150709, accent: 0xff2d4a, accentEmissive: 0x660012, skin: 0xe9e1ea, lining: 0x8a0018 }
};

const BLOOD = 0xff1a3c;
const DARK_BLOOD = 0x8a0018;

const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
const circleGeo = new THREE.CircleGeometry(1, 48);
const dropGeo = new THREE.OctahedronGeometry(0.18, 0);
// Cánh dơi (tam giác) & thân dơi
const wingShape = new THREE.Shape();
wingShape.moveTo(0, 0); wingShape.lineTo(0.9, 0.25); wingShape.lineTo(0.75, -0.05); wingShape.lineTo(0.55, 0.05); wingShape.lineTo(0.35, -0.12); wingShape.lineTo(0, -0.1);
const wingGeo = new THREE.ShapeGeometry(wingShape);
const batBodyGeo = new THREE.BoxGeometry(0.22, 0.2, 0.35);
// Skin Vua Đen Vocalt: mắt xích, ô cờ
const linkGeo = new THREE.TorusGeometry(0.2, 0.06, 6, 14);
linkGeo.scale(1, 1.5, 1);
const squareGeo = new THREE.PlaneGeometry(1, 1);
const squareBoxGeo = new THREE.BoxGeometry(1, 1, 1);
const VOID = 0xa64dff;       // tím khí quỷ (thay đỏ máu khi mặc skin Vua Đen Vocalt)
const VOID_DEEP = 0x3a0a66;
const SHARED = new Set([sphereGeo, ringGeo, circleGeo, dropGeo, wingGeo, batBodyGeo, linkGeo, squareGeo, squareBoxGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

// Màu đặc (không cộng sáng) - đỏ máu cộng sáng trên nền tối dễ thành hồng nhạt
function solidMat(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
}

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose();
    if (o.material) o.material.dispose();
  });
}

export class BloodVampire extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Huyết Dạ',
      ...opts,
      kit: VAMPIRE_SKILLS,
      stats: VAMPIRE_STATS,
      championId: 'vampire',
      palette: VAMPIRE_PALETTES[team] || VAMPIRE_PALETTES.blue
    });

    this.frenzyTimer = 0;      // > 0: đang Huyết Cuồng (sau X)
    this.blinkCharges = 0;     // số lần Huyết Ảnh Bộ còn lại
    this.blinkGap = 0;         // nghỉ giữa 2 lần tốc biến
    this.bloodStacks = 0;      // nội tại Huyết Khát
    this.bloodTimer = 0;       // còn bao lâu thì mất tầng
    this.markTarget = null;    // kẻ địch mang Huyết Ấn
    this.markTimer = 0;
    this.markFx = null;
    this.latch = null;         // đang bám gặm: { target, left, timer }
    this.zCharges = 0;         // số lần Z miễn hồi chiêu còn lại (sau khi bật C)
    this.zChargeTimer = 0;     // còn bao lâu thì hết lượt Z miễn hồi chiêu
    this.zChargeGap = 0;       // nghỉ giữa 2 lần Z miễn hồi chiêu
    this.immuneTimer = 0;      // > 0: đang trong chiêu C - miễn khống chế
    this.undyingTimer = 0;     // > 0: bất tử (vẫn mất máu, dừng ở 1)
    this.immuneFlashCd = 0;
    this.effects = [];         // hiệu ứng tạm: { timer, duration, tick(k), dispose() }
    this.onHeal = null;        // (amount) - giao diện hiện số hồi máu
  }

  // ---------- MÔ HÌNH: tóc đen vuốt ngược, mắt đỏ rực, răng nanh, áo choàng cổ cao, móng vuốt ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;

    const hairMat = stdMat(this, 0x0d0b10, { roughness: 0.35, metalness: 0.2 });
    const capeMat = stdMat(this, 0x0f0a0e, { roughness: 0.7, side: THREE.DoubleSide });
    const liningMat = stdMat(this, P.lining, { roughness: 0.5, side: THREE.DoubleSide });
    const whiteMat = stdMat(this, 0xf4f0f4, { roughness: 0.8 });
    const gemMat = stdMat(this, P.accent, { emissive: P.accent, emissiveIntensity: 0.9 });
    const clawMat = stdMat(this, 0x3a0a12, { metalness: 0.4, roughness: 0.3 });
    const bootMat = stdMat(this, 0x0c0a0e, { roughness: 0.5, metalness: 0.2 });

    // Mặt: mắt đỏ phát sáng (sáng hơn khi Huyết Khát lên tầng), 2 răng nanh
    const eyeIdx = this.materials.length;
    addFace(this, this.head, { eyeGlow: BLOOD, brow: 0x111111, mouth: 0x3a0010, mood: 'fierce' });
    this.eyeMat = this.materials[eyeIdx];
    for (const s of [-1, 1]) box(this.head, whiteMat, 0.07, 0.15, 0.04, s * 0.1, -0.36, 0.645);

    // Tóc đen bóng vuốt ngược, mái nhọn chữ V giữa trán
    box(this.head, hairMat, 1.36, 0.26, 1.36, 0, 0.71, 0);
    box(this.head, hairMat, 1.36, 1.05, 0.3, 0, 0.22, -0.56);
    for (const s of [-1, 1]) box(this.head, hairMat, 0.16, 0.55, 1.0, s * 0.62, 0.38, -0.12);
    const peak = box(this.head, hairMat, 0.34, 0.34, 0.1, 0, 0.55, 0.62);
    peak.rotation.z = Math.PI / 4;

    // Áo choàng: mặt ngoài đen, lót màu phe; cổ áo dựng cao sau gáy
    const cape = box(this.torso, capeMat, 2.3, 3.0, 0.06, 0, -0.45, -0.62, true);
    cape.rotation.x = 0.12;
    const lining = box(this.torso, liningMat, 2.1, 2.8, 0.02, 0, -0.42, -0.57);
    lining.rotation.x = 0.12;
    for (const s of [-1, 1]) {
      const collar = box(this.torso, capeMat, 0.85, 1.1, 0.08, s * 0.62, 1.35, -0.4);
      collar.rotation.set(-0.25, s * 0.35, s * -0.3);
      const inner = box(this.torso, liningMat, 0.72, 0.95, 0.02, s * 0.6, 1.33, -0.35);
      inner.rotation.copy(collar.rotation);
    }

    // Áo gi-lê màu lót + nơ cổ trắng + trâm đá quý phát sáng
    box(this.torso, liningMat, 0.95, 1.7, 0.06, 0, -0.05, 0.52);
    box(this.torso, whiteMat, 0.36, 0.5, 0.08, 0, 0.6, 0.55);
    box(this.torso, gemMat, 0.22, 0.22, 0.08, 0, 0.85, 0.59);
    box(this.torso, capeMat, 2.06, 0.22, 1.06, 0, -0.85, 0); // đai lưng

    // Cổ tay áo ren trắng, móng vuốt dài
    addCuffs(this, whiteMat, 0.22, -0.48);
    for (const arm of [this.leftArm, this.rightArm]) {
      for (const x of [-0.3, 0, 0.3]) {
        const claw = box(arm, clawMat, 0.1, 0.45, 0.1, x, -1.2, 0.32);
        claw.rotation.x = 0.45;
      }
    }
    addBoots(this, bootMat);

    // Quầng máu bao quanh người khi Huyết Cuồng
    this.aura = new THREE.Mesh(sphereGeo, glowMat(BLOOD, 0));
    this.aura.position.y = 3.0;
    this.aura.scale.setScalar(2.8);
    this.aura.visible = false;
    this.group.add(this.aura);

    // Lớp khiên máu (khung lưới) khi miễn khống chế & bất tử trong chiêu C
    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({
      color: 0xff4d6d, wireframe: true, transparent: true, opacity: 0, depthWrite: false
    }));
    this.shell.position.y = 3.0;
    this.shell.scale.setScalar(3.3);
    this.shell.visible = false;
    this.group.add(this.shell);
  }

  // ---------- TRẠNG THÁI ----------
  get inFrenzy() {
    return this.frenzyTimer > 0;
  }

  // Phím đang ở dạng "dùng lại" (X = Huyết Ảnh Bộ). Chỉ báo / giao diện đọc hàm này.
  isRecast(key) {
    return key === 'X' && this.inFrenzy && this.blinkCharges > 0;
  }

  // Đang có lượt Z miễn hồi chiêu (sau khi bật C)
  get hasZCharges() {
    return this.zCharges > 0 && this.zChargeTimer > 0;
  }

  // Ô Z sáng lên khi Huyết Cuồng (cắn trúng sẽ gặm 2 lần) hoặc còn lượt Z miễn hồi chiêu
  get zEmpowered() {
    return this.inFrenzy || this.hasZCharges;
  }

  get isBusy() {
    return super.isBusy || !!this.latch;
  }

  // Huyết Khát: +x% mọi sát thương mỗi tầng
  get damageMultiplier() {
    return 1 + this.bloodStacks * VAMPIRE_SKILLS.PASSIVE.damagePerStack;
  }

  // Huyết Ấn: thêm sát thương lên đúng mục tiêu mang ấn (lớp gốc gọi khi đánh thường)
  damageAgainst(target) {
    return this.isMarked(target) ? 1 + VAMPIRE_SKILLS.C.damageBonus : 1;
  }

  dmgTo(target, base) {
    return Math.round(base * this.damageMultiplier * this.damageAgainst(target));
  }

  isMarked(target) {
    return !!target && target === this.markTarget && this.markTimer > 0 && !target.isDead;
  }

  // Số tầng Huyết Khát hiện ở góc ô chiêu Z
  get stackCount() {
    return this.bloodStacks;
  }

  get stackSlot() {
    return 'Z';
  }

  // Huyết Ảnh Bộ: không tính hồi chiêu X (chỉ nghỉ ngắn giữa 2 lần), không tốn năng lượng
  // Sau khi bật C: Z không tính hồi chiêu (chỉ nghỉ ngắn giữa 2 lần)
  getCooldown(key) {
    if (this.isRecast(key)) return this.blinkGap;
    if (key === 'Z' && this.hasZCharges) return this.zChargeGap;
    return super.getCooldown(key);
  }

  hasManaFor(key) {
    if (this.isRecast(key)) return true;
    return super.hasManaFor(key);
  }

  // Huyết Ấn chưa có kẻ địch nào trong tầm thì không dùng được (ô chiêu ám xanh)
  isSkillBlocked(key) {
    if (key !== 'C' || !this.world) return false;
    const range = VAMPIRE_SKILLS.C.range;
    return !this.biteables(this.world).some(u => horizontalDistance(this.position, u.position) <= range + (u.hitRadius ?? CHAMPION.hitRadius));
  }

  // ---------- TRONG CHIÊU C: MIỄN KHỐNG CHẾ & BẤT TỬ ----------
  get isUnstoppable() {
    return this.immuneTimer > 0 && !this.isDead;
  }

  showImmune() {
    if (this.immuneFlashCd > 0) return;
    this.immuneFlashCd = 0.3;
    this.spawnMist(this.position.clone());
  }

  applyStun(duration, vfx = null) {
    if (this.isUnstoppable) { this.showImmune(); return; }
    super.applyStun(duration, vfx);
  }

  pullTowards(targetPos, duration, stunDuration, vfx = null) {
    if (this.isUnstoppable) { this.showImmune(); return; }
    super.pullTowards(targetPos, duration, stunDuration, vfx);
  }

  knockback(dir, force, upVelocity = 0) {
    if (this.isUnstoppable) return;
    super.knockback(dir, force, upVelocity);
  }

  knockup(upVelocity, stunDuration, vfx = null) {
    if (this.isUnstoppable) { this.showImmune(); return; }
    super.knockup(upVelocity, stunDuration, vfx);
  }

  lockMobility(duration) {
    if (this.isUnstoppable) return;
    super.lockMobility(duration);
  }

  // Bất tử: VẪN MẤT MÁU bình thường (số sát thương hiện đủ), chỉ là máu dừng ở 1 - không chết
  get isUndying() {
    return this.undyingTimer > 0 && !this.isDead;
  }

  takeDamage(amount, kind = 'taken', source = null) {
    if (!this.isUndying || this.isPuppet) return super.takeDamage(amount, kind, source);
    if (this.isDead) return 0;
    [amount, kind] = itemHit(amount, kind, source, this); // trang bị (giáp của mình, sát thương của người đánh)
    const actual = this.health.damage(Math.min(amount, Math.max(0, this.health.current - 1)));
    if (source) this.lastDamageSource = source;
    if (amount > 0) {
      if (this.onDamage) this.onDamage(amount, this.position, 'taken');
      this.world?.notifyDamage(this, amount, kind, source);
    }
    if (this.health.current <= 1) this.showImmune();
    return actual;
  }

  // Bị khống chế: buông con mồi đang gặm
  cancelActions() {
    super.cancelActions();
    this.latch = null;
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
    this.latch = null;
    this.frenzyTimer = 0;
    this.blinkCharges = 0;
    this.blinkGap = 0;
    this.bloodStacks = 0;
    this.bloodTimer = 0;
    this.zCharges = 0;
    this.zChargeTimer = 0;
    this.zChargeGap = 0;
    this.immuneTimer = 0;
    this.undyingTimer = 0;
    this.clearMark();
  }

  // Hút máu: hồi cho bản thân (máy khách chơi qua mạng không tự hồi - máu theo chủ phòng)
  heal(amount) {
    if (amount <= 0 || this.isDead || this.isPuppet) return;
    this.health.restore(amount);
    this.onHeal?.(amount);
  }

  addBloodStack() {
    const P = VAMPIRE_SKILLS.PASSIVE;
    this.bloodStacks = Math.min(P.maxStacks, this.bloodStacks + 1);
    this.bloodTimer = P.duration;
  }

  // ---------- TIỆN ÍCH ----------
  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  // Điểm ngắm giới hạn trong tầm
  clampAim(aim, range) {
    const dir = this.forwardTo(aim);
    const d = aim ? Math.min(range, horizontalDistance(this.position, aim)) : range;
    return this.position.clone().addScaledVector(dir, d).setY(0);
  }

  // Kẻ địch cắn / đóng ấn được: không phải công trình, nhìn thấy được
  biteables(targets) {
    return this.getSkillTargets(targets).filter(u =>
      !u.isStructure && !u.isDead && (!this.world || this.world.canSee(this.team, u)));
  }

  // Mục tiêu gần điểm p nhất trong bán kính, ưu tiên tướng / hình nhân hơn lính
  nearestTo(p, list, radius) {
    let best = null;
    let bestScore = Infinity;
    for (const u of list) {
      const r = u.hitRadius ?? CHAMPION.hitRadius;
      const d = horizontalDistance(u.position, p);
      if (d > radius + r) continue;
      const score = d - (u.isChampion || u.isDummy ? 3 : 0);
      if (score < bestScore) { bestScore = score; best = u; }
    }
    return best;
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castBite(aimPoint, vfx, targets, camera);
    if (key === 'X') return this.isRecast('X') ? this.castBlink(aimPoint, vfx, camera) : this.castGaze(vfx, targets, camera);
    if (key === 'C') return this.castMark(aimPoint, vfx, targets, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  // Dịch chuyển tức thời tới dest (đã kẹp trong bản đồ)
  teleport(dest, vfx) {
    if (vfx) vfx.spawnDashGhost(this.root);
    this.spawnMist(this.position.clone());
    this.spawnBats(this.position.clone(), 6, null, 0.55);
    dest.y = 0;
    this.world?.clampToBounds(dest, this.hitRadius);
    if (this.vocalt) { this.spawnVoidPortal(this.position.clone()); this.spawnVoidPortal(dest.clone()); }
    this.isDashing = false;
    this.isLeaping = false;
    this.isGrounded = true;
    this.jumpVelocity = 0;
    this.position.copy(dest);
    this.group.position.copy(dest);
    this.spawnMist(dest.clone());
    soundFX.playDash();
  }

  // ---------- Z: HUYẾT ẢNH PHỆ ----------
  // Chọn con mồi: mục tiêu mang Huyết Ấn trong tầm (tự khoá), không thì kẻ địch gần điểm tốc biến.
  // Bị giam (không tốc biến được): chỉ cắn được kẻ đứng sát mình.
  pickBiteTarget(aim, targets) {
    const cfg = VAMPIRE_SKILLS.Z;
    const list = this.biteables(targets);
    if (this.isMobilityLocked) return this.nearestTo(this.position, list, cfg.biteRadius);
    const marked = this.markTarget;
    if (this.isMarked(marked) && list.includes(marked) &&
        horizontalDistance(this.position, marked.position) <= cfg.range + cfg.biteRadius) {
      return marked;
    }
    return this.nearestTo(this.clampAim(aim, cfg.range), list, cfg.biteRadius);
  }

  castBite(aim, vfx, targets, camera) {
    if (this.hasZCharges) {
      // Lượt miễn hồi chiêu sau C: vẫn tốn năng lượng, không đặt hồi chiêu
      if (!this.canCast('Z')) return false;
      if (!this.replaying) this.mana.spend(this.kit.Z.manaCost);
      this.zCharges--;
      this.zChargeGap = VAMPIRE_SKILLS.C.zChargeGap;
    } else if (!this.beginCast('Z')) {
      return false;
    }
    const cfg = VAMPIRE_SKILLS.Z;
    const target = this.pickBiteTarget(aim, targets);
    const dir = this.forwardTo(aim);

    if (!this.isMobilityLocked) {
      let dest;
      if (target) {
        // Đứng ngay trước mặt con mồi (phía mình)
        const back = new THREE.Vector3(this.position.x - target.position.x, 0, this.position.z - target.position.z);
        if (back.lengthSq() < 0.01) back.set(-Math.sin(this.facingAngle), 0, -Math.cos(this.facingAngle));
        back.normalize();
        const r = target.hitRadius ?? CHAMPION.hitRadius;
        dest = target.position.clone().addScaledVector(back, Math.max(cfg.blinkOffset, r + 0.6));
      } else {
        dest = this.clampAim(aim, cfg.range);
      }
      this.teleport(dest, vfx);
    }

    if (target) {
      this.faceTowards(target.position);
      const bites = this.inFrenzy ? cfg.frenzyBites : 1;
      this.biteOnce(target, vfx);
      if (bites > 1 && !target.isDead) {
        // Bám vào gặm tiếp (đứng yên trong lúc gặm)
        this.latch = { target, left: bites - 1, timer: cfg.biteInterval };
        this.castPoseTimer = cfg.biteInterval * (bites - 1) + 0.1;
      } else {
        this.castPoseTimer = 0.2;
      }
      camera?.addShake?.(bites > 1 ? 0.25 : 0.15);
    } else {
      this.faceTowards(this.position.clone().add(dir));
      this.castPoseTimer = 0.12;
    }
    return true;
  }

  // Một lần gặm: sát thương, hồi healRatio lượng máu cắn được, +1 tầng Huyết Khát
  biteOnce(target, vfx) {
    const cfg = VAMPIRE_SKILLS.Z;
    const dmg = this.dmgTo(target, cfg.damage);
    const actual = target.takeDamage(dmg, 'skill', this);
    this.heal(Math.round(actual * cfg.healRatio));
    this.addBloodStack();
    this.faceTowards(target.position);
    this.spawnBite(target.position.clone());
    this.spawnBloodDrain(target.position.clone());
    this.spawnBloodSplash(target.position.clone());
    if (this.vocalt) { this.spawnShackle(target.position.clone(), 1.5, 0.5); this.spawnCheckerFloor(target.position.clone(), 2.4, 0.55, 1.1); }
    if (vfx) vfx.spawnHitSparks(target.position.clone().setY(2.6));
    soundFX.playHitImpact(true);
  }

  updateLatch(dt, vfx) {
    const l = this.latch;
    if (!l) return;
    const t = l.target;
    if (this.isDead || !this.canAct || t.isDead || horizontalDistance(this.position, t.position) > 6) {
      this.latch = null;
      this.castPoseTimer = 0;
      return;
    }
    this.faceTowards(t.position);
    l.timer -= dt;
    if (l.timer > 0) return;
    this.biteOnce(t, vfx);
    l.left--;
    l.timer = VAMPIRE_SKILLS.Z.biteInterval;
    if (l.left <= 0 || t.isDead) {
      this.latch = null;
      this.castPoseTimer = Math.min(this.castPoseTimer, 0.1);
    }
  }

  // ---------- X: NHIẾP HỒN HUYẾT ĐỒNG ----------
  castGaze(vfx, targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = VAMPIRE_SKILLS.X;
    this.frenzyTimer = cfg.frenzyDuration;
    this.blinkCharges = cfg.blinkCharges;
    this.blinkGap = cfg.blinkGap;
    this.castPoseTimer = 0.2;

    for (const t of this.getSkillTargets(targets)) {
      if (t.isStructure) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(this.position, t.position) > cfg.radius + r) continue;
      t.takeDamage(this.dmgTo(t, cfg.damage), 'skill', this);
      if (!t.isDead) t.applyStun?.(cfg.stun, vfx);
      if (this.vocalt && !t.isDead) this.spawnShackle(t.position.clone(), 1.6, cfg.stun + 0.3);
    }

    this.spawnGazeWave(this.position.clone(), cfg.radius);
    this.spawnBloodEye(this.position.clone());
    if (this.vocalt) { this.spawnCheckerFloor(this.position.clone(), cfg.radius + 1, 1.0); this.spawnQueens(this.position.clone(), cfg.radius + 1); }
    soundFX.playStunChime();
    soundFX.playEarthStomp();
    camera?.addShake?.(0.25);
    return true;
  }

  // ---------- X (Huyết Cuồng): HUYẾT ẢNH BỘ - tốc biến ngắn ----------
  castBlink(aim, vfx, camera) {
    if (!this.canCast('X') || this.isMobilityLocked) return false;
    const cfg = VAMPIRE_SKILLS.X;
    this.blinkCharges = Math.max(0, this.blinkCharges - 1);
    this.blinkGap = cfg.blinkGap;
    const dir = this.forwardTo(aim);
    const aimDist = aim ? horizontalDistance(this.position, aim) : 0;
    const dist = aimDist > 1.5 ? Math.min(cfg.blinkDistance, aimDist) : cfg.blinkDistance;
    this.faceTowards(this.position.clone().add(dir));
    this.teleport(this.position.clone().addScaledVector(dir, dist), vfx);
    camera?.addShake?.(0.08);
    return true;
  }

  // ---------- C: HUYẾT ẤN TOẢ HỒN ----------
  markCandidates(targets) {
    const range = VAMPIRE_SKILLS.C.range;
    return this.biteables(targets).filter(u =>
      !u.isMinion && horizontalDistance(this.position, u.position) <= range + (u.hitRadius ?? CHAMPION.hitRadius));
  }

  castMark(aim, vfx, targets, camera) {
    if (!this.canCast('C')) return false;
    const cfg = VAMPIRE_SKILLS.C;
    // Ưu tiên tướng / hình nhân gần điểm ngắm; không có thì lính gần điểm ngắm
    const p = this.clampAim(aim, cfg.range);
    const target = this.nearestTo(p, this.markCandidates(targets), cfg.pickRadius) ||
      this.nearestTo(p, this.biteables(targets).filter(u => horizontalDistance(this.position, u.position) <= cfg.range), cfg.pickRadius);
    if (!target || !this.beginCast('C')) return false;

    this.setMark(target, cfg.duration);
    target.lockMobility?.(cfg.lockDuration);
    this.zCharges = cfg.zCharges;
    this.zChargeTimer = cfg.duration;
    this.zChargeGap = 0;
    // Miễn khống chế & bất tử: gỡ luôn khống chế / khoá lướt / làm chậm đang dính
    this.immuneTimer = cfg.immuneDuration;
    this.undyingTimer = cfg.undyingDuration;
    this.mobilityLockTimer = 0;
    this.slowTimer = 0;
    this.faceTowards(target.position);
    this.castPoseTimer = 0.2;
    this.spawnTendril(this.position.clone(), target.position.clone());
    if (this.vocalt) { this.spawnChainLine(this.position.clone(), target.position.clone()); this.spawnShackle(target.position.clone(), 1.8, 0.7); }
    this.spawnBats(this.position.clone(), 10, target.position.clone(), 0.45);

    soundFX.playPullWhoosh();
    soundFX.playStunChime();
    camera?.addShake?.(0.12);
    return true;
  }

  setMark(target, duration) {
    if (this.markTarget !== target) this.clearMark();
    this.markTarget = target;
    this.markTimer = duration;
    if (!this.markFx) {
      // Vòng máu dưới chân + viên ấn hình thoi xoay trên đầu
      const group = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, solidMat(this.cBlood, 0.85));
      ring.rotation.x = -Math.PI / 2;
      ring.scale.setScalar(1.9);
      ring.position.y = 0.08;
      group.add(ring);
      const floor = new THREE.Mesh(circleGeo, solidMat(this.cDark, 0.28));
      floor.rotation.x = -Math.PI / 2;
      floor.scale.setScalar(1.9);
      floor.position.y = 0.06;
      group.add(floor);
      const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshBasicMaterial({ color: this.cBlood }));
      sigil.scale.set(0.7, 1.2, 0.7);
      sigil.position.y = 7.3;
      group.add(sigil);
      this.scene.add(group);
      this.markFx = { group, ring, sigil };
      if (this.vocalt) this.dressVocaltMark(this.markFx);
    }
  }

  clearMark() {
    this.markTarget = null;
    this.markTimer = 0;
    if (this.markFx) {
      this.scene.remove(this.markFx.group);
      disposeTree(this.markFx.group);
      this.markFx = null;
    }
  }

  updateMark(dt) {
    if (!this.markTarget) return;
    this.markTimer -= dt;
    const t = this.markTarget;
    if (this.markTimer <= 0 || t.isDead) { this.clearMark(); return; }
    const fx = this.markFx;
    if (!fx) return;
    fx.group.position.set(t.position.x, 0, t.position.z);
    fx.group.visible = !this.world || this.world.canSee(this.team, t);
    fx.sigil.rotation.y += dt * 3;
    fx.sigil.position.y = 7.3 + Math.sin(this.animTime * 4) * 0.2 + t.position.y;
    if (fx.king) { fx.king.rotation.y += dt * 2; fx.king.position.y = fx.sigil.position.y; fx.chain.rotation.y -= dt * 1.2; }
    const blink = this.markTimer < 0.8 ? 0.5 + 0.5 * Math.sin(this.animTime * 30) : 1;
    fx.ring.material.opacity = (0.65 + 0.25 * Math.sin(this.animTime * 8)) * blink;
  }

  // ---------- ĐÁNH THƯỜNG: cào móng vuốt (logic trúng của lớp gốc) + vệt cào đỏ ----------
  punch(vfx, targets) {
    const starting = this.canAct && !this.isPunching && !this.isDashing && !this.isLeaping && this.attackCooldown <= 0;
    const combo = this.comboIndex;
    const hit = super.punch(vfx, targets);
    if (starting) {
      this.spawnClaw(combo === 3, combo);
      if (this.vocalt) this.spawnVoidClaw(combo === 3, combo);
    }
    return hit;
  }

  // ---------- HIỆU ỨNG ----------
  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  // 3 vệt cào song song chéo trước mặt
  spawnClaw(finisher, combo) {
    const reach = VAMPIRE_SKILLS.M1.reach;
    const group = new THREE.Group();
    group.position.set(this.position.x, this.position.y + 2.6, this.position.z);
    group.rotation.y = this.facingAngle;
    const tilt = (combo % 2 === 0 ? 1 : -1) * 0.6;
    const len = finisher ? 3.6 : 2.8;
    const marks = [];
    for (const off of [-0.45, 0, 0.45]) {
      const geo = new THREE.PlaneGeometry(finisher ? 0.22 : 0.16, len);
      const m = new THREE.Mesh(geo, solidMat(this.cBlood, 0.9));
      m.position.set(off, 0, reach * 0.55);
      m.rotation.z = tilt;
      group.add(m);
      marks.push(m);
    }
    this.scene.add(group);
    this.addEffect(finisher ? 0.28 : 0.2, (k) => {
      for (const m of marks) {
        m.scale.y = 0.4 + 0.8 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2);
        m.material.opacity = 0.9 * (1 - k * k);
      }
    }, () => { this.scene.remove(group); disposeTree(group); });
  }

  // Một con dơi: thân + 2 cánh vỗ
  makeBat() {
    const g = new THREE.Group();
    const mat = solidMat(0x1a0508, 0.95);
    const body = new THREE.Mesh(batBodyGeo, mat);
    g.add(body);
    const eye = new THREE.Mesh(dropGeo, new THREE.MeshBasicMaterial({ color: this.cBlood }));
    eye.scale.setScalar(0.35);
    eye.position.set(0, 0.06, 0.18);
    g.add(eye);
    const wings = [];
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wingGeo, mat);
      w.scale.set(s, 1, 1);
      w.position.x = s * 0.08;
      g.add(w);
      wings.push({ w, s });
    }
    g.userData.wings = wings;
    return g;
  }

  // Đàn dơi: bung ra từ `from` (to = null) hoặc bay từ `from` tới `to`
  spawnBats(from, n = 8, to = null, duration = 0.6) {
    const bats = [];
    for (let i = 0; i < n; i++) {
      const b = this.makeBat();
      b.scale.setScalar(0.9 + Math.random() * 0.6);
      const off = new THREE.Vector3((Math.random() - 0.5) * 1.5, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 1.5);
      const start = from.clone().setY(0).add(off);
      const a = Math.random() * Math.PI * 2;
      const end = to
        ? to.clone().setY(0).add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5))
        : start.clone().add(new THREE.Vector3(Math.sin(a) * 4, 2 + Math.random() * 2, Math.cos(a) * 4));
      b.position.copy(start);
      this.scene.add(b);
      bats.push({ b, start, end, ph: Math.random() * 6, wob: Math.random() * 6 });
    }
    this.addEffect(duration, (k) => {
      for (const t of bats) {
        t.b.position.lerpVectors(t.start, t.end, k);
        t.b.position.y += Math.sin(k * 12 + t.wob) * 0.25;
        t.b.lookAt(t.end.x, t.b.position.y, t.end.z);
        for (const { w, s } of t.b.userData.wings) w.rotation.y = s * Math.sin(this.animTime * 40 + t.ph) * 0.9;
        const fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
        t.b.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = 0.95 * fade; } });
      }
    }, () => { for (const t of bats) { this.scene.remove(t.b); disposeTree(t.b); } });
  }

  // Máu bắn tung toé + vũng máu trên đất (khi cắn)
  spawnBloodSplash(pos) {
    const drops = [];
    for (let i = 0; i < 10; i++) {
      const d = new THREE.Mesh(dropGeo, solidMat(i % 2 ? this.cBlood : this.cDark, 1));
      d.position.set(pos.x, 2.6, pos.z);
      d.scale.setScalar(0.8 + Math.random() * 0.8);
      const a = Math.random() * Math.PI * 2, v = 2 + Math.random() * 3;
      d.userData.v = new THREE.Vector3(Math.sin(a) * v, 3 + Math.random() * 3, Math.cos(a) * v);
      this.scene.add(d);
      drops.push(d);
    }
    const p0 = new THREE.Vector3(pos.x, 2.6, pos.z);
    this.addEffect(0.5, (k) => {
      for (const d of drops) {
        const v = d.userData.v;
        d.position.set(p0.x + v.x * k, Math.max(0.1, p0.y + v.y * k - 9 * k * k), p0.z + v.z * k);
        d.material.opacity = 1 - k * k;
      }
    }, () => { for (const d of drops) { this.scene.remove(d); d.material.dispose(); } });
    // Vũng máu loang rồi khô dần
    const pool = new THREE.Mesh(circleGeo, solidMat(this.cDark, 0.7));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(pos.x + (Math.random() - 0.5), 0.05, pos.z + (Math.random() - 0.5));
    this.scene.add(pool);
    this.addEffect(1.6, (k) => {
      pool.scale.setScalar(0.4 + 1.1 * Math.min(1, k * 4));
      pool.material.opacity = 0.7 * (1 - k);
    }, () => { this.scene.remove(pool); pool.material.dispose(); });
  }

  // Con mắt máu khổng lồ mở ra trên đầu (Nhiếp Hồn Huyết Đồng), quay về camera
  spawnBloodEye(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, 8, pos.z);
    const white = new THREE.Mesh(sphereGeo, solidMat(0x2a0006, 0.9));
    white.scale.set(2.4, 1.1, 0.2);
    const iris = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: this.cBlood, transparent: true, opacity: 1 }));
    iris.scale.set(0.8, 0.8, 0.25);
    iris.position.z = 0.05;
    const pupil = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: 0x050002, transparent: true, opacity: 1 }));
    pupil.scale.set(0.16, 0.65, 0.3);
    pupil.position.z = 0.1;
    const rim = new THREE.Mesh(sphereGeo, glowMat(this.cBlood, 0.35));
    rim.scale.set(3.0, 1.5, 0.15);
    g.add(rim, white, iris, pupil);
    this.scene.add(g);
    this.addEffect(0.7, (k) => {
      if (this.camera) g.quaternion.copy(this.camera.quaternion);
      const open = k < 0.25 ? k / 0.25 : (k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1); // mở rồi nhắm
      g.scale.set(1, Math.max(0.05, open), 1);
      const fade = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
      g.traverse(o => { if (o.material) o.material.opacity = (o === rim ? 0.35 : 0.95) * fade; });
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // Khói máu khi tốc biến
  spawnMist(pos) {
    const puff = new THREE.Mesh(sphereGeo, solidMat(this.cDark, 0.55));
    puff.position.set(pos.x, 2.6, pos.z);
    puff.scale.setScalar(0.8);
    this.scene.add(puff);
    const ring = new THREE.Mesh(ringGeo, solidMat(this.cBlood, 0.8));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.08, pos.z);
    this.scene.add(ring);
    this.addEffect(0.35, (k) => {
      puff.scale.setScalar(0.8 + 1.6 * k);
      puff.material.opacity = 0.55 * (1 - k);
      ring.scale.setScalar(0.5 + 2.2 * Math.sqrt(k));
      ring.material.opacity = 0.8 * (1 - k);
    }, () => {
      for (const m of [puff, ring]) { this.scene.remove(m); m.material.dispose(); }
    });
  }

  // Dấu răng nanh: 2 vệt đỏ cắm xuống chỗ con mồi
  spawnBite(pos) {
    const group = new THREE.Group();
    group.position.set(pos.x, 3.2, pos.z);
    group.rotation.y = this.facingAngle;
    const fangs = [];
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }));
      f.rotation.x = Math.PI; // mũi nanh chĩa xuống
      f.position.set(s * 0.35, 0.9, -0.6);
      group.add(f);
      fangs.push(f);
    }
    this.scene.add(group);
    this.addEffect(0.22, (k) => {
      for (const f of fangs) {
        f.position.y = 0.9 - 1.0 * Math.min(1, k * 2.2);
        f.material.opacity = 1 - k * k;
      }
    }, () => { this.scene.remove(group); disposeTree(group); });
  }

  // Giọt máu bay từ con mồi về người (hút máu)
  spawnBloodDrain(from) {
    const drops = [];
    for (let i = 0; i < 7; i++) {
      const d = new THREE.Mesh(dropGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? this.cBlood : this.cDark, transparent: true, opacity: 1 }));
      d.userData.off = new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.8 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6);
      d.userData.delay = i * 0.03;
      d.position.copy(from).add(d.userData.off);
      this.scene.add(d);
      drops.push(d);
    }
    const start = from.clone();
    this.addEffect(0.5, (k) => {
      for (const d of drops) {
        const t = Math.max(0, Math.min(1, (k * 0.5 - d.userData.delay) / 0.3));
        const src = start.clone().add(d.userData.off);
        const dst = this.position.clone().setY(3.0);
        d.position.lerpVectors(src, dst, t * t);
        d.position.y += Math.sin(t * Math.PI) * 1.2;
        d.rotation.y += 0.3;
        d.material.opacity = t >= 1 ? 0 : 1;
      }
    }, () => {
      for (const d of drops) { this.scene.remove(d); d.material.dispose(); }
    });
  }

  // Sóng mắt đỏ toả ra quanh người (Nhiếp Hồn Huyết Đồng)
  spawnGazeWave(pos, radius) {
    const floor = new THREE.Mesh(circleGeo, solidMat(this.cDark, 0.4));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(pos.x, 0.06, pos.z);
    this.scene.add(floor);
    const edge = new THREE.Mesh(ringGeo, solidMat(this.cBlood, 0.95));
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(pos.x, 0.09, pos.z);
    this.scene.add(edge);
    const dome = new THREE.Mesh(sphereGeo, glowMat(this.cBlood, 0.35));
    dome.position.set(pos.x, 0, pos.z);
    this.scene.add(dome);
    this.addEffect(0.45, (k) => {
      const r = radius * (0.25 + 0.75 * Math.sqrt(k));
      floor.scale.setScalar(r);
      edge.scale.setScalar(r);
      dome.scale.set(r, r * 0.45, r);
      floor.material.opacity = 0.4 * (1 - k);
      edge.material.opacity = 0.95 * (1 - k * k);
      dome.material.opacity = 0.35 * (1 - k);
    }, () => {
      for (const m of [floor, edge, dome]) { this.scene.remove(m); m.material.dispose(); }
    });
  }

  // Sợi xích máu nối từ mình tới mục tiêu khi đóng ấn
  spawnTendril(from, to) {
    const a = from.clone().setY(3.0);
    const b = to.clone().setY(3.0);
    const seg = b.clone().sub(a);
    const len = Math.max(0.1, seg.length());
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), solidMat(this.cBlood, 0.95));
    beam.position.copy(a).addScaledVector(seg, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), seg.normalize());
    beam.scale.y = len;
    this.scene.add(beam);
    this.addEffect(0.3, (k) => {
      beam.material.opacity = 0.95 * (1 - k);
      beam.scale.x = beam.scale.z = 1 - 0.7 * k;
    }, () => { this.scene.remove(beam); disposeTree(beam); });
  }

  // ========================================================
  // HIỆU ỨNG RIÊNG SKIN VUA ĐEN VOCALT (người dùng: 1 trong 2 skin chính -> chiêu phải đẹp)
  // Chỉ là hình ảnh, số liệu y hệt bản gốc. Chủ đề vua đen trong giấc mơ bàn cờ:
  // máu đỏ -> khí quỷ tím, sàn cờ đen tím loang ra, quân hậu đen trồi lên, xích trói, cổng hư không.
  // ========================================================
  get vocalt() {
    return this.skin?.fx === 'vocalt';
  }
  get cBlood() { return this.vocalt ? VOID : BLOOD; }
  get cDark() { return this.vocalt ? VOID_DEEP : DARK_BLOOD; }

  // Sàn cờ: ô đen / ô tím phát sáng hiện dần từ tâm ra (gợn sóng) rồi tắt
  spawnCheckerFloor(pos, radius, duration = 0.8, cell = 1.4) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.07, pos.z);
    g.rotation.y = this.facingAngle;
    const tiles = [];
    const n = Math.ceil(radius / cell);
    for (let i = -n; i <= n; i++) {
      for (let j = -n; j <= n; j++) {
        const cx = (i + 0.5) * cell - cell / 2, cz = (j + 0.5) * cell - cell / 2;
        const d = Math.hypot(cx, cz);
        if (d > radius) continue;
        const light = (i + j) % 2 === 0;
        const m = new THREE.Mesh(squareGeo, light ? glowMat(VOID, 0) : solidMat(0x07040c, 0));
        m.rotation.x = -Math.PI / 2;
        m.scale.setScalar(cell * 0.94);
        m.position.set(cx, light ? 0.01 : 0, cz);
        g.add(m);
        tiles.push({ m, d: d / radius, light });
      }
    }
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      for (const t of tiles) {
        const on = Math.max(0, Math.min(1, (k - t.d * 0.35) / 0.15));
        const off = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
        t.m.material.opacity = (t.light ? 0.6 : 0.75) * on * off;
      }
    }, () => { this.scene.remove(g); g.traverse(o => o.material?.dispose()); });
  }

  // Vòng mắt xích siết quanh mục tiêu (trói) rồi tan
  spawnShackle(pos, radius = 1.6, duration = 0.6) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a2232, emissive: VOID, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3, transparent: true });
    const links = [];
    for (let ring = 0; ring < 2; ring++) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + ring * 0.26;
        const l = new THREE.Mesh(linkGeo, mat);
        l.rotation.set(Math.PI / 2, a, i % 2 ? Math.PI / 2 : 0);
        g.add(l);
        links.push({ l, a, y: 1.2 + ring * 1.5 });
      }
    }
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      const r = radius * (1.8 - 0.8 * Math.min(1, k / 0.3));
      for (const x of links) x.l.position.set(Math.sin(x.a) * r, x.y, Math.cos(x.a) * r);
      g.rotation.y += 0.08;
      mat.opacity = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
    }, () => { this.scene.remove(g); mat.dispose(); });
  }

  // Xích phóng thẳng từ a tới b (đóng ấn)
  spawnChainLine(from, to, duration = 0.45) {
    const a = from.clone().setY(3), b = to.clone().setY(3);
    const seg = b.clone().sub(a);
    const len = seg.length();
    const dir = seg.clone().normalize();
    const n = Math.max(2, Math.round(len / 0.42));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2a2232, emissive: VOID, emissiveIntensity: 0.8, metalness: 0.5, roughness: 0.3, transparent: true });
    const g = new THREE.Group();
    const links = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.Mesh(linkGeo, mat);
      l.position.copy(a).addScaledVector(dir, ((i + 0.5) / n) * len);
      l.quaternion.copy(q);
      if (i % 2) l.rotateY(Math.PI / 2);
      l.visible = false;
      g.add(l);
      links.push(l);
    }
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      const shown = Math.ceil(n * Math.min(1, k / 0.3));
      links.forEach((l, i) => { l.visible = i < shown; });
      mat.opacity = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
    }, () => { this.scene.remove(g); mat.dispose(); });
  }

  // Quân hậu đen trồi lên quanh vòng rồi chìm xuống (7 vị vua bị lừa)
  spawnQueens(pos, radius, duration = 0.9) {
    const black = new THREE.MeshStandardMaterial({ color: 0x0c0910, metalness: 0.4, roughness: 0.25, transparent: true });
    const gem = new THREE.MeshStandardMaterial({ color: 0xb35cff, emissive: 0x8a2cff, emissiveIntensity: 1.2, transparent: true });
    const qs = [];
    for (let i = 0; i < 7; i++) {
      const q = makeChessQueen({ materials: [] }, black, gem);
      const a = (i / 7) * Math.PI * 2 + this.facingAngle;
      q.position.set(pos.x + Math.sin(a) * radius * 0.85, -1.5, pos.z + Math.cos(a) * radius * 0.85);
      q.scale.setScalar(2.2);
      this.scene.add(q);
      qs.push(q);
    }
    this.addEffect(duration, (k) => {
      const up = k < 0.3 ? k / 0.3 : k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      for (const q of qs) { q.position.y = -1.5 + 2.6 * (1 - (1 - up) * (1 - up)); q.rotation.y += 0.04; }
      black.opacity = gem.opacity = Math.min(1, up * 1.5);
    }, () => { for (const q of qs) { this.scene.remove(q); q.traverse(o => o.geometry?.dispose()); } black.dispose(); gem.dispose(); });
  }

  // Cổng hư không dưới chân khi tốc biến: đĩa đen viền tím + mắt xích bay lên
  spawnVoidPortal(pos, duration = 0.5) {
    const disk = new THREE.Mesh(circleGeo, solidMat(0x05020a, 0.9));
    const rim = new THREE.Mesh(ringGeo, glowMat(VOID, 0.95));
    for (const m of [disk, rim]) { m.rotation.x = -Math.PI / 2; m.position.set(pos.x, 0.07, pos.z); this.scene.add(m); }
    rim.position.y = 0.09;
    const motes = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(dropGeo, glowMat(i % 2 ? VOID : 0xe8c8ff, 0.9));
      const a = Math.random() * Math.PI * 2, r = Math.random() * 1.4;
      m.position.set(pos.x + Math.sin(a) * r, 0.2, pos.z + Math.cos(a) * r);
      m.userData.vy = 3 + Math.random() * 4;
      this.scene.add(m);
      motes.push(m);
    }
    this.addEffect(duration, (k) => {
      const s = 2.2 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2);
      disk.scale.setScalar(s * (1 - k * 0.5));
      rim.scale.setScalar(s * 1.05);
      rim.rotation.z += 0.2;
      disk.material.opacity = 0.9 * (1 - k);
      rim.material.opacity = 0.95 * (1 - k);
      for (const m of motes) { m.position.y += m.userData.vy * 0.016; m.material.opacity = 0.9 * (1 - k); }
    }, () => { for (const m of [disk, rim, ...motes]) { this.scene.remove(m); m.material.dispose(); } });
  }

  // Vết cào tím phát sáng bổ sung (vệt mờ rộng phía sau vết cào chính) + đốm sáng
  spawnVoidClaw(finisher, combo) {
    const reach = VAMPIRE_SKILLS.M1.reach;
    const group = new THREE.Group();
    group.position.set(this.position.x, this.position.y + 2.6, this.position.z);
    group.rotation.y = this.facingAngle;
    const tilt = (combo % 2 === 0 ? 1 : -1) * 0.6;
    const marks = [];
    for (const off of [-0.45, 0, 0.45]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(finisher ? 0.7 : 0.5, finisher ? 4.2 : 3.2), glowMat(VOID, 0.5));
      m.position.set(off, 0, reach * 0.55 - 0.05);
      m.rotation.z = tilt;
      group.add(m);
      marks.push(m);
    }
    this.scene.add(group);
    this.addEffect(finisher ? 0.35 : 0.26, (k) => {
      for (const m of marks) { m.scale.y = 0.4 + 0.8 * Math.sin(Math.min(1, k * 1.5) * Math.PI / 2); m.material.opacity = 0.5 * (1 - k); }
    }, () => { this.scene.remove(group); disposeTree(group); });
    if (finisher) {
      const front = this.position.clone().add(new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle)).multiplyScalar(reach * 0.8));
      this.spawnCheckerFloor(front, 2.6, 0.5, 1.1);
    }
  }

  // Ấn vua đen trên đầu mục tiêu (thay viên ấn hình thoi): thập tự quân vua + vòng xích xoay dưới chân
  dressVocaltMark(fx) {
    fx.sigil.visible = false;
    const king = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: VOID });
    const dark = new THREE.MeshBasicMaterial({ color: 0x1a0f24 });
    const add = (w, h, d, x, y, mat = m) => { const b = new THREE.Mesh(squareBoxGeo, mat); b.scale.set(w, h, d); b.position.set(x, y, 0); king.add(b); };
    add(0.24, 1.1, 0.24, 0, 0.55);
    add(0.8, 0.24, 0.24, 0, 0.75);
    add(0.9, 0.3, 0.5, 0, -0.1, dark);
    add(0.6, 0.5, 0.4, 0, -0.45, dark);
    king.position.y = 7.3;
    fx.group.add(king);
    fx.king = king;
    const chain = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: 0x2a2232, emissive: VOID, emissiveIntensity: 0.6, metalness: 0.5, roughness: 0.3 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const l = new THREE.Mesh(linkGeo, cm);
      l.position.set(Math.sin(a) * 2.0, 0.25, Math.cos(a) * 2.0);
      l.rotation.set(Math.PI / 2, a, i % 2 ? Math.PI / 2 : 0);
      chain.add(l);
    }
    fx.group.add(chain);
    fx.chain = chain;
  }

  // ---------- TƯ THẾ: đang gặm thì chồm người tới, hai tay vồ ----------
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (this.latch) {
      const k = Math.min(1, 20 * dt);
      this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, 0.55, k);
      this.head.rotation.x = THREE.MathUtils.lerp(this.head.rotation.x, 0.3, k);
    }
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    if (vfx?.camera) this.camera = vfx.camera; // để con mắt máu quay mặt về người xem
    const P = VAMPIRE_SKILLS.PASSIVE;
    if (this.frenzyTimer > 0) {
      this.frenzyTimer = Math.max(0, this.frenzyTimer - dt);
      if (this.frenzyTimer <= 0) this.blinkCharges = 0;
    }
    if (this.blinkGap > 0) this.blinkGap = Math.max(0, this.blinkGap - dt);
    if (this.zChargeGap > 0) this.zChargeGap = Math.max(0, this.zChargeGap - dt);
    if (this.immuneTimer > 0) this.immuneTimer = Math.max(0, this.immuneTimer - dt);
    if (this.undyingTimer > 0) this.undyingTimer = Math.max(0, this.undyingTimer - dt);
    if (this.immuneFlashCd > 0) this.immuneFlashCd -= dt;
    if (this.shell) {
      const on = this.isUnstoppable;
      this.shell.visible = on;
      if (on) {
        // Đang bất tử: khiên đậm; hết bất tử (chỉ còn miễn khống chế): khiên mờ; sắp hết thì nhấp nháy
        const blink = this.immuneTimer < 0.8 ? 0.4 + 0.6 * Math.abs(Math.sin(this.animTime * 15)) : 1;
        this.shell.material.opacity = (this.isUndying ? 0.6 : 0.25) * blink;
        this.shell.rotation.y += dt * 1.5;
      }
    }
    if (this.zChargeTimer > 0) {
      this.zChargeTimer = Math.max(0, this.zChargeTimer - dt);
      if (this.zChargeTimer <= 0) this.zCharges = 0;
    }
    if (this.bloodTimer > 0) {
      this.bloodTimer = Math.max(0, this.bloodTimer - dt);
      if (this.bloodTimer <= 0) this.bloodStacks = 0;
    }
    if (!this.isDead) this.updateLatch(dt, vfx);
    this.updateMark(dt);

    // Mắt đỏ rực theo tầng Huyết Khát; quầng máu khi Huyết Cuồng
    if (this.eyeMat) this.eyeMat.emissiveIntensity = 0.9 + 1.6 * (this.bloodStacks / P.maxStacks);
    if (this.aura) {
      const on = this.inFrenzy && !this.isDead;
      this.aura.visible = on;
      if (on) {
        const pulse = 0.75 + 0.25 * Math.sin(this.animTime * 9);
        this.aura.material.opacity = 0.22 * pulse * Math.min(1, this.frenzyTimer / 0.5);
        this.aura.scale.setScalar(2.6 + 0.4 * pulse);
      }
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

  // ---------- CHƠI QUA MẠNG ----------
  // Trạng thái lúc tung chiêu, để máy khách diễn lại đúng dạng chiêu (X thường hay tốc biến, Z gặm 1 hay nhiều lần)
  netCastState() {
    return { vb: this.isRecast('X') ? 1 : 0, fz: this.inFrenzy ? 1 : 0, zc: this.hasZCharges ? 1 : 0 };
  }

  applyNetCastState(v, key) {
    if (!v) return;
    if (key === 'X') {
      this.blinkCharges = v.vb ? Math.max(this.blinkCharges, 1) : 0;
      if (v.vb) this.frenzyTimer = Math.max(this.frenzyTimer, 0.5);
    } else if (key === 'Z') {
      this.frenzyTimer = v.fz ? Math.max(this.frenzyTimer, 0.5) : 0;
      if (v.zc) { this.zCharges = Math.max(this.zCharges, 1); this.zChargeTimer = Math.max(this.zChargeTimer, 0.5); }
      else this.zCharges = 0;
    }
  }

  netExt(opp) {
    const r2 = (v) => Math.round(v * 100) / 100;
    return {
      fr: r2(this.frenzyTimer), bc: this.blinkCharges, bs: this.bloodStacks, bt: r2(this.bloodTimer),
      zc: this.zCharges, zt: r2(this.zChargeTimer), zg: r2(this.zChargeGap), it: r2(this.immuneTimer), ud: r2(this.undyingTimer),
      mk: this.markTarget && this.markTarget === opp ? r2(this.markTimer) : 0
    };
  }

  applyNetExt(ext, opp) {
    this.frenzyTimer = ext.fr;
    this.blinkCharges = ext.bc;
    this.bloodStacks = ext.bs;
    this.bloodTimer = ext.bt;
    this.zCharges = ext.zc ?? 0;
    this.zChargeTimer = ext.zt ?? 0;
    this.zChargeGap = ext.zg ?? 0;
    this.immuneTimer = ext.it ?? 0;
    this.undyingTimer = ext.ud ?? 0;
    if (ext.mk > 0 && opp) this.setMark(opp, ext.mk);
    else if (this.markTarget === opp) this.clearMark();
  }
}
