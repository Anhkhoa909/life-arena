import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { AXOLOTL_SKILLS, AXOLOTL_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addBoots } from './modelParts.js';
import { lineHazard } from './hazards.js';

// ========================================================
// TƯỚNG 11: HẮC GIÔNG · MẶC TRIỀU HUYẾT NHÃN - kỳ giông (axolotl) đen mắt đỏ (ý tưởng của người dùng)
// Hướng HOÁ HUYẾT LONG (người dùng chọn 29/11): đánh nhau tích NỘ, đầy nộ thì hoá rồng kỳ giông khổng lồ.
//  Nội tại Tái Sinh : đang lặn / đứng trên vệt mực của mình thì hồi máu
//  Z - Lặn Mực     : chìm xuống đất (không bị chọn làm mục tiêu), chạy nhanh, nhả vệt mực làm chậm;
//                    trồi lên phun cột mực: sát thương + hất tung
//  X - Xoáy Vĩ     : lao lên rồi xoáy lưỡi mực vòng lớn (vẫn đi được); đang lặn thì trồi lên ngay rồi lao
//  C - Hoá Huyết Long (cần đầy nộ): gầm hất văng, hoá rồng 6s - to gấp đôi, hồi máu, chịu đòn tốt hơn;
//    Z -> LONG ĐỘN : lặn ngầm lao thẳng xé đất, mọi kẻ địch trên đường bị hất tung
//    X -> LONG VĨ  : quật đuôi một vòng lớn, đẩy văng + làm chậm
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

const K = AXOLOTL_SKILLS;

// Không dùng màu phe trên người (người dùng): 2 phe như nhau, phe nhận ra qua thanh máu
const AXO_PALETTES = {
  blue: { torso: 0x17171d, legs: 0x101015, accent: 0x5c1420, accentEmissive: 0x000000, skin: 0x1d1d26 },
  red: { torso: 0x17171d, legs: 0x101015, accent: 0x5c1420, accentEmissive: 0x000000, skin: 0x1d1d26 }
};

const BLOOD = 0xff2a44;      // đỏ máu sáng (viền, mắt, tia)
const BLOOD_DEEP = 0x9a0f24;
const INK = 0x07070c;        // mực đen
const INK_GLOSS = 0x2c2c3c;  // ánh bóng trên mặt mực
const INK_EDGE = 0x3a0612;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
const circleGeo = new THREE.CircleGeometry(1, 36);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const coneGeo = new THREE.ConeGeometry(1, 1, 6);
const geyserGeo = new THREE.CylinderGeometry(0.75, 1, 1, 18, 1, true);
const SHARED = new Set([boxGeo, ringGeo, circleGeo, sphereGeo, coneGeo, geyserGeo]);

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

// Lưỡi mực hình lưỡi liềm (phần vành khuyên) nằm phẳng trên mặt đất, mép ngoài viền đỏ
function crescent(rIn, rOut, start, len, opacity = 0.9, ink = INK, blood = BLOOD) {
  const g = new THREE.Group();
  g.add(flat(new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 28, 1, start, len), solidMat(ink, opacity)), 0));
  g.add(flat(new THREE.Mesh(new THREE.RingGeometry(rOut - 0.22, rOut + 0.05, 28, 1, start, len), glowMat(blood, opacity)), 0.01));
  return g;
}

export class BlackAxolotl extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Axo',
      ...opts,
      kit: AXOLOTL_SKILLS,
      stats: AXOLOTL_STATS,
      championId: 'axolotl',
      palette: AXO_PALETTES[team] || AXO_PALETTES.blue
    });
    this.rage = 0;
    this.rageIdle = 0;
    this.dragonTimer = 0;       // > 0: đang hoá rồng
    this.submergeTimer = 0;     // > 0: đang lặn dưới đất (Z thường)
    this.inkTimer = 0;
    this.rippleCd = 0;
    this.inks = [];             // vũng mực: { pos, timer, mesh }
    this.xDash = null;          // X thường: { timer, start, end }
    this.spinTimer = 0;         // > 0: đang xoáy lưỡi mực
    this.spinTick = 0;
    this.spinAngle = 0;
    this.burrow = null;         // Long Độn: { timer, start, end, dir, hit, spikeAt }
    this.sweep = null;          // Long Vĩ: { timer, a0, hit, slices }
    this.effects = [];
    this.healAcc = 0;           // hồi máu cộng dồn -> hiện số mỗi giây
    this.healShowCd = 1;
    this.sinkY = 0;             // mô hình chìm xuống khi lặn
    this.scaleNow = 1;
    this.auraCd = 0;
    this.barLift = 0;           // thanh máu nâng lên khi hoá rồng (unitBars)
    this.onHeal = null;         // main.js gắn để hiện số hồi máu
  }

  // ---------- MÔ HÌNH ----------
  // Kỳ giông đen: đầu bè, mắt đỏ phát sáng, không miệng, 3 cặp mang đỏ, ngực + bụng đỏ sẫm, đuôi có vây.
  // Phần RỒNG (ẩn khi thường): sừng cong, gai lưng, móng vuốt, gân đỏ phát sáng.
  buildModel() {
    super.buildModel();
    const P = this.palette;
    const skinMat = stdMat(this, P.skin, { roughness: 0.3, metalness: 0.15 });
    const bellyMat = stdMat(this, 0x5c1420, { roughness: 0.65 }); // ngực + bụng đỏ sẫm (người dùng: đỏ tươi quá chói)
    const gillMat = stdMat(this, 0x5a0a18, { roughness: 0.4, emissive: 0x3a0510 });
    const gillTipMat = new THREE.MeshStandardMaterial({ color: this.fxBlood, emissive: this.fxBlood, emissiveIntensity: 0.7 });
    const finMat = stdMat(this, 0x24222c, { roughness: 0.4 });
    const hornMat = stdMat(this, 0x0c0c12, { roughness: 0.25, metalness: 0.4 });
    this.veinMat = new THREE.MeshStandardMaterial({ color: this.fxBlood, emissive: this.fxBlood, emissiveIntensity: 1.2 });
    this.materials.push(gillTipMat, this.veinMat);

    // Đầu bè ngang (phủ lên đầu vuông), mắt đỏ phát sáng
    box(this.head, skinMat, 1.75, 0.95, 1.45, 0, -0.08, 0.02);
    this.eyeMat = new THREE.MeshStandardMaterial({ color: this.fxBlood, emissive: this.fxBlood, emissiveIntensity: 1.0 });
    this.materials.push(this.eyeMat);
    for (const s of [-1, 1]) {
      box(this.head, this.eyeMat, 0.26, 0.26, 0.2, s * 0.62, 0.12, 0.72);
      box(this.head, solidMat(0x000000), 0.1, 0.16, 0.04, s * 0.62, 0.12, 0.83);
    }
    // 3 cặp mang dựng ra sau, có lông tơ, đầu mang đỏ sáng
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

    // Thân đen, ngực + bụng đỏ sẫm, vệt đỏ dọc sống lưng
    box(this.torso, bellyMat, 1.4, 1.75, 0.06, 0, -0.05, 0.52);
    for (let i = 0; i < 4; i++) box(this.torso, gillTipMat, 0.16, 0.16, 0.1, 0, 0.75 - i * 0.45, -0.53);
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
      part(seg, finMat, 0.06, sz * 0.9 + 0.25, 0.7, 0, sz * 0.5 + 0.1, -0.3);
      part(seg, gillTipMat, 0.07, 0.07, 0.7, 0, sz + 0.25, -0.3);
      parent.add(seg);
      this.tailSegs.push(seg);
      parent = seg;
    }
    this.tail.rotation.x = 0.35;

    // ----- PHẦN RỒNG (chỉ hiện khi hoá rồng) -----
    this.dragonParts = [];
    const addDragon = (obj) => { obj.visible = false; this.dragonParts.push(obj); return obj; };
    for (const s of [-1, 1]) {
      // Sừng cong ra sau
      const horn = new THREE.Group();
      horn.position.set(s * 0.5, 0.45, -0.1);
      horn.rotation.set(-0.9, 0, s * -0.35);
      const h1 = new THREE.Mesh(coneGeo, hornMat); h1.scale.set(0.22, 1.1, 0.22); h1.position.y = 0.5; horn.add(h1);
      const h2 = new THREE.Mesh(coneGeo, this.veinMat); h2.scale.set(0.1, 0.4, 0.1); h2.position.y = 1.1; horn.add(h2);
      this.head.add(addDragon(horn));
      // Móng vuốt 3 ngón mỗi tay
      const arm = s < 0 ? this.leftArm : this.rightArm;
      const claws = new THREE.Group();
      for (let k = -1; k <= 1; k++) {
        const c = new THREE.Mesh(coneGeo, hornMat);
        c.scale.set(0.12, 0.55, 0.12);
        c.position.set(k * 0.3, -1.25, 0.35);
        c.rotation.x = Math.PI + 0.5;
        claws.add(c);
      }
      arm.add(addDragon(claws));
      // Gân đỏ phát sáng dọc tay
      arm.add(addDragon(part(new THREE.Group(), this.veinMat, 0.08, 1.5, 1.04, s * 0.5, -0.2, 0)));
    }
    // Gai lưng dọc sống lưng + đuôi
    const spikes = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Mesh(coneGeo, i % 2 ? hornMat : this.veinMat);
      sp.scale.set(0.2, 0.7 - i * 0.08, 0.2);
      sp.position.set(0, 0.85 - i * 0.5, -0.75);
      sp.rotation.x = -0.6;
      spikes.add(sp);
    }
    this.torso.add(addDragon(spikes));
    for (const seg of this.tailSegs.slice(0, 4)) {
      const sp = new THREE.Mesh(coneGeo, this.veinMat);
      sp.scale.set(0.14, 0.45, 0.14);
      sp.position.set(0, 0.85, -0.3);
      seg.add(addDragon(sp));
    }

    // Đôi mắt đỏ nổi trên mặt đất khi lặn (thuộc group -> phe địch không thấy vì cả group bị ẩn)
    this.lurkEyes = new THREE.Group();
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(sphereGeo, glowMat(this.fxBlood, 0.95));
      e.scale.set(0.22, 0.16, 0.22);
      e.position.set(s * 0.45, 0.25, 0.6);
      this.lurkEyes.add(e);
    }
    this.lurkEyes.visible = false;
    this.group.add(this.lurkEyes);

    // Lưỡi mực xoáy quanh người khi xoáy (X thường): 3 lưỡi liềm mực viền đỏ
    this.blades = new THREE.Group();
    const R = K.X.radius;
    for (let i = 0; i < 3; i++) {
      const b = crescent(R - 1.6, R, (i / 3) * Math.PI * 2, 1.2, 0.85, this.fxInk, this.fxBlood);
      b.position.y = 1.0 + i * 0.35;
      this.blades.add(b);
    }
    this.blades.visible = false;
    this.group.add(this.blades);
  }

  // ---------- MÀU HIỆU ỨNG (skin đổi được qua skin.fxColors) ----------
  // Đọc this.skin (gắn trước buildModel) -> cả mô hình lẫn hiệu ứng chiêu đổi màu theo skin.
  get fxBlood() { return this.skin?.fxColors?.blood ?? BLOOD; }
  get fxInk() { return this.skin?.fxColors?.ink ?? INK; }
  get fxGloss() { return this.skin?.fxColors?.gloss ?? INK_GLOSS; }
  get fxEdge() { return this.skin?.fxColors?.edge ?? INK_EDGE; }
  // Skin Huyết Giáp: giọt mực thành mảnh giáp vụn, va chạm toé tia lửa
  get fxShards() { return !!this.skin?.fxColors?.shards; }
  get fxSpark() { return this.skin?.fxColors?.spark ?? null; }

  // ---------- TRẠNG THÁI ----------
  get isDragon() { return this.dragonTimer > 0 && !this.isDead; }
  get isSubmerged() { return this.submergeTimer > 0 && !this.isDead; }
  get isSpinning() { return this.spinTimer > 0 && !this.isDead; }
  get isUntargetable() { return this.isSubmerged || (!!this.burrow && !this.isDead); }

  // Dạng rồng: Z / X là chiêu rồng (ô chiêu đổi tên + vùng ngắm riêng)
  isRecast(key) { return this.isDragon && (key === 'Z' || key === 'X'); }

  // C cần đầy nộ, đang là rồng thì không dùng lại được
  isSkillBlocked(key) { return key === 'C' && (this.isDragon || this.rage < K.C.rageNeeded); }

  // Ô C hiện số nộ (rồng: số giây còn lại)
  get stackCount() { return this.isDragon ? Math.ceil(this.dragonTimer) : Math.floor(this.rage); }
  get stackSlot() { return 'C'; }

  // Lặn: x2.5 tốc ĐI BỘ (chạy nước rút không cộng thêm) · Xoáy: chậm lại · Rồng: nhanh hơn chút
  get moveSpeedMultiplier() {
    if (this.isSubmerged) return K.Z.speedMultiplier * this.walkSpeed / (this.isSprinting ? this.sprintSpeed : this.walkSpeed);
    if (this.isSpinning) return K.X.spinSpeedFactor;
    if (this.isDragon) return 1.1;
    return 1;
  }

  get damageMultiplier() { return this.isDragon ? K.C.damageBonus : 1; }
  get isEmpowered() { return this.isDragon; } // ô C sáng khi đang là rồng
  recastCost(key) { return this.kit[key]?.manaCost ?? 0; } // ô chiêu rồng hiện năng lượng của chiêu rồng
  get ignoreCollision() { return super.ignoreCollision || this.isUntargetable; }
  get isBusy() { return super.isBusy || !!this.xDash || !!this.burrow || !!this.sweep; }

  canCast(key) {
    if (this.replaying) return true;
    if (this.isSubmerged && key !== 'X') return false;
    if (this.isSkillBlocked(key)) return false;
    return super.canCast(key);
  }

  // Dạng rồng chịu đòn tốt hơn; bị tướng địch đánh trúng thì tích nộ
  takeDamage(amount, kind = 'taken', source = null) {
    if (this.isDragon) amount *= K.C.damageTaken;
    const got = super.takeDamage(amount, kind, source);
    if (got > 0 && source?.isChampion && source.team !== this.team) this.gainRage(K.RAGE.perHitTaken);
    return got;
  }

  // Nộ nhận được khi đánh trúng: tướng / hình nhân luyện tập đủ, lính 1/4, trụ không có
  rageFor(t, n) {
    if (t.isChampion || t.isDummy) return n;
    if (t.isMinion) return n * K.RAGE.minionFactor;
    return 0;
  }

  gainRage(n) {
    if (n <= 0) return;
    this.rageIdle = 0;
    if (this.isPuppet || this.isDragon || this.isDead) return;
    this.rage = Math.min(K.RAGE.max, this.rage + n);
  }

  // Trúng 1 mục tiêu bằng chiêu: tướng thì tích nộ
  skillHit(t, dmg, kind = 'skill') {
    t.takeDamage(Math.round(dmg * this.damageMultiplier), kind, this);
    this.gainRage(this.rageFor(t, K.RAGE.perSkillHit));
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
    if (key === 'Z') return this.isDragon ? this.castBurrow(aimPoint, targets, camera) : this.castDive(camera);
    if (key === 'X') return this.isDragon ? this.castSweep(targets, camera) : this.castSpin(aimPoint, targets, camera);
    if (key === 'C') return this.castTransform(targets, camera);
    return false;
  }

  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  cancelActions() {
    super.cancelActions();
    this.xDash = null;
    this.spinTimer = 0;
    this.sweep = null;
  }

  die(killer = null) {
    super.die(killer);
    this.resetState();
  }

  respawn() {
    super.respawn();
    this.resetState();
    this.rage = 0;
  }

  resetState() {
    this.submergeTimer = 0;
    this.xDash = null;
    this.spinTimer = 0;
    this.burrow = null;
    this.sweep = null;
    this.sinkY = 0;
    if (this.root) this.root.position.y = 0;
    if (this.dragonTimer > 0 || this.kit !== AXOLOTL_SKILLS) this.endDragon();
  }

  // ---------- ĐÁNH THƯỜNG: quật đuôi (thường) / vồ cắn (rồng) + vệt cào mực ----------
  damageAgainst(target) {
    this.lastPunchTarget = target;
    return 1;
  }

  punch(vfx, targets) {
    if (this.isSubmerged || this.xDash || this.burrow) return false;
    const starting = this.canAct && !this.isPunching && !this.isDashing && this.attackCooldown <= 0 && !this.isParalyzed;
    this.lastPunchTarget = null;
    const finisher = this.comboIndex === 3;
    const hit = super.punch(vfx, targets);
    if (starting) this.spawnSlash(finisher);
    if (hit && this.lastPunchTarget) this.gainRage(this.rageFor(this.lastPunchTarget, K.RAGE.perBasic));
    return hit;
  }

  // ---------- Z: LẶN MỰC ----------
  castDive(camera) {
    if (!this.beginCast('Z')) return false;
    this.submergeTimer = K.Z.duration;
    this.spinTimer = 0;
    this.inkTimer = 0;
    this.rippleCd = 0;
    const p = this.position.clone().setY(0);
    this.spawnSplash(p, 2.4, 12);
    this.spawnSpikeRing(p, 1.6, 6, 0.9);
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.08);
    return true;
  }

  // Trồi lên: phun cột mực + gợn sóng đỏ, sát thương + hất tung (máy khách chỉ vẽ)
  surface(targets = this.world) {
    if (this.submergeTimer <= 0) return;
    this.submergeTimer = 0;
    const cfg = K.Z;
    const pos = this.position.clone().setY(0);
    this.spawnGeyser(pos, 7, 1.6);
    this.spawnRipple(pos, cfg.surfaceRadius, 0.55, this.fxBlood);
    this.spawnSplash(pos, 3.2, 16);
    soundFX.playEarthStomp();
    if (this.isPuppet || this.isDead) return;
    for (const t of this.getSkillTargets(targets)) {
      if (t.isStructure) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(pos, t.position) > cfg.surfaceRadius + r) continue;
      this.skillHit(t, cfg.surfaceDamage);
      if (!t.isDead) t.knockup?.(cfg.surfaceKnockup, cfg.surfaceStun);
    }
  }

  // ---------- X: XOÁY VĨ HUYẾT LUÂN ----------
  castSpin(aim, targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = K.X;
    if (this.isSubmerged) this.surface(targets); // đang lặn: trồi lên (cột mực) rồi lao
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
    const cfg = K.X;
    if (this.xDash) {
      const d = this.xDash;
      d.timer += dt;
      const k = Math.min(1, d.timer / cfg.dashTime);
      this.position.lerpVectors(d.start, d.end, k);
      this.position.y = Math.sin(k * Math.PI) * 1.6; // "lao lên"
      if (Math.random() < 0.8) this.spawnInkDrop(this.position.clone().setY(1.5 + Math.random()));
      if (k >= 1) {
        this.xDash = null;
        this.position.y = 0;
        this.spinTimer = cfg.spinTime;
        this.spinTick = 0;
        this.spawnRipple(this.position.clone().setY(0), cfg.radius, 0.35, this.fxBlood);
        this.spawnSplash(this.position.clone().setY(0), 2.2, 8);
      }
      return;
    }
    if (this.spinTimer <= 0) return;
    this.spinTimer = Math.max(0, this.spinTimer - dt);
    // Lưỡi mực văng giọt ra theo tiếp tuyến
    if (Math.random() < 0.6) {
      const a = Math.random() * Math.PI * 2;
      this.spawnInkDrop(new THREE.Vector3(this.position.x + Math.sin(a) * cfg.radius, 1 + Math.random(), this.position.z + Math.cos(a) * cfg.radius), Math.random() < 0.3 ? this.fxBlood : this.fxInk);
    }
    this.spinTick -= dt;
    if (this.spinTick <= 0) {
      this.spinTick += cfg.spinTime / cfg.ticks;
      soundFX.playPunchWhoosh();
      if (!this.isPuppet) {
        let hitAny = false;
        for (const t of this.getSkillTargets(targets)) {
          if (t.isStructure) continue;
          const r = t.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(this.position, t.position) > cfg.radius + r) continue;
          this.skillHit(t, cfg.damagePerTick);
          if (!t.isDead) t.applySlow?.(cfg.tickSlow, cfg.tickSlowDuration);
          this.spawnHitInk(t.position);
          hitAny = true;
        }
        if (hitAny) { soundFX.playHitImpact(false); camera?.addShake?.(0.1); }
      }
    }
  }

  // ---------- C: HOÁ HUYẾT LONG ----------
  castTransform(targets, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = K.C;
    this.enterDragon(true);
    if (!this.isPuppet) {
      this.rage = 0;
      const before = this.health.current;
      this.health.restore(this.health.max * cfg.heal);
      const got = Math.round(this.health.current - before);
      if (got > 0) this.onHeal?.(got);
      // Gầm: sát thương + hất văng quanh người
      for (const t of this.getSkillTargets(targets)) {
        if (t.isStructure) continue;
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        if (horizontalDistance(this.position, t.position) > cfg.roarRadius + r) continue;
        t.takeDamage(Math.round(cfg.roarDamage * this.damageMultiplier), 'ult', this);
        if (!t.isDead && t.knockback) {
          const dir = new THREE.Vector3(t.position.x - this.position.x, 0, t.position.z - this.position.z);
          if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
          t.knockback(dir.normalize(), cfg.roarKnockback, 7);
        }
      }
    }
    this.castPoseTimer = 0.45;
    const p = this.position.clone().setY(0);
    this.spawnTransformColumn(p);
    this.spawnRipple(p, cfg.roarRadius, 0.5, this.fxBlood);
    this.spawnSpikeRing(p, cfg.roarRadius * 0.7, 10, 1.8);
    soundFX.playFierceRoar();
    soundFX.playGroundSlamImpact();
    camera?.addShake?.(0.5);
    return true;
  }

  // Vào dạng rồng (fx: có hiệu ứng). Máy khách cũng gọi theo trạng thái chủ phòng.
  enterDragon() {
    const cfg = K.C;
    this.dragonTimer = cfg.duration;
    this.kit = { ...AXOLOTL_SKILLS, Z: K.DRAGON_Z, X: K.DRAGON_X, M1: K.DRAGON_M1 };
    this.cdZMax = K.DRAGON_Z.cooldown;
    this.cdXMax = K.DRAGON_X.cooldown;
    this.cdZ = 0;
    this.cdX = 0;
    this.submergeTimer = 0;
    this.xDash = null;
    this.spinTimer = 0;
    this.hitRadius = cfg.hitRadius;
    this.barLift = 4.5;
    for (const p of this.dragonParts || []) p.visible = true;
  }

  endDragon() {
    this.dragonTimer = 0;
    this.kit = AXOLOTL_SKILLS;
    this.cdZMax = K.Z.cooldown;
    this.cdXMax = K.X.cooldown;
    this.cdZ = Math.min(this.cdZ, this.cdZMax);
    this.cdX = Math.min(this.cdX, this.cdXMax);
    this.burrow = null;
    this.sweep = null;
    this.hitRadius = CHAMPION.hitRadius;
    this.barLift = 0;
    for (const p of this.dragonParts || []) p.visible = false;
  }

  // ---------- RỒNG Z: LONG ĐỘN - lặn ngầm lao thẳng, xé đất ----------
  castBurrow(aim, targets, camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = K.DRAGON_Z;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    const start = this.position.clone().setY(0);
    const end = start.clone().addScaledVector(dir, this.isMobilityLocked ? 0 : cfg.distance);
    this.world?.clampToBounds(end, this.hitRadius);
    this.burrow = { timer: 0, start, end, dir, hit: new Set(), spikeAt: 0 };
    this.spawnSplash(start, 3, 12);
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.2);
    return true;
  }

  updateBurrow(dt, targets, camera) {
    const b = this.burrow;
    if (!b) return;
    const cfg = K.DRAGON_Z;
    b.timer += dt;
    const k = Math.min(1, b.timer / cfg.travelTime);
    this.position.lerpVectors(b.start, b.end, k);
    this.position.y = 0;
    const len = horizontalDistance(b.start, b.end);
    const along = len * k;
    // Gai đỏ đen trồi lên dọc đường xé đất
    while (b.spikeAt <= along) {
      const p = b.start.clone().addScaledVector(b.dir, b.spikeAt);
      const side = new THREE.Vector3(b.dir.z, 0, -b.dir.x);
      for (const s of [-1, 1]) this.spawnSpike(p.clone().addScaledVector(side, s * (0.6 + Math.random() * 0.9)), 1.4 + Math.random() * 1.3);
      this.spawnInkDrop(p.clone().setY(0.6), this.fxBlood);
      b.spikeAt += 1.1;
    }
    // Mọi kẻ địch trên đoạn đã đi qua: sát thương + hất tung (mỗi kẻ 1 lần)
    if (!this.isPuppet) {
      for (const t of this.getSkillTargets(targets)) {
        if (b.hit.has(t) || t.isStructure) continue;
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        const tx = t.position.x - b.start.x, tz = t.position.z - b.start.z;
        const a = tx * b.dir.x + tz * b.dir.z;
        if (a < -r || a > along + r) continue;
        if (Math.abs(tx * b.dir.z - tz * b.dir.x) > cfg.width / 2 + r) continue;
        b.hit.add(t);
        this.skillHit(t, cfg.damage);
        if (!t.isDead) t.knockup?.(cfg.knockup, cfg.stun);
        this.spawnHitInk(t.position);
        soundFX.playHitImpact(true);
        camera?.addShake?.(0.2);
      }
    }
    if (k >= 1) {
      this.burrow = null;
      const p = this.position.clone().setY(0);
      this.spawnGeyser(p, 9, 2.2);
      this.spawnRipple(p, 4, 0.45, this.fxBlood);
      this.spawnSplash(p, 3.5, 14);
      this.spawnCrack(b.start, b.end, cfg.width);
      soundFX.playGroundSlamImpact();
    }
  }

  // ---------- RỒNG X: LONG VĨ - quật đuôi một vòng lớn ----------
  castSweep(targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = K.DRAGON_X;
    // Vệt quét: 12 lát hình quạt, hiện dần theo đuôi quét
    const slices = [];
    const g = new THREE.Group();
    g.position.set(this.position.x, 0.12, this.position.z);
    const a0 = this.facingAngle;
    for (let i = 0; i < 12; i++) {
      // Hướng thế giới a (atan2(x, z)) <-> góc vành khuyên nằm phẳng: theta = a - PI/2. Lát i: từ a0 - (i+1)·30° tới a0 - i·30°
      const c = crescent(cfg.radius * 0.35, cfg.radius, a0 - (i + 1) * (Math.PI / 6) - Math.PI / 2, Math.PI / 6 + 0.02, 0.9, this.fxInk, this.fxBlood);
      c.visible = false;
      g.add(c);
      slices.push(c);
    }
    this.scene.add(g);
    this.sweep = { timer: 0, a0, hit: new Set(), slices, group: g };
    soundFX.playPunchWhoosh(3);
    camera?.addShake?.(0.15);
    return true;
  }

  updateSweep(dt, targets, camera) {
    const s = this.sweep;
    if (!s) return;
    const cfg = K.DRAGON_X;
    s.timer += dt;
    const k = Math.min(1, s.timer / cfg.sweepTime);
    const swept = k * Math.PI * 2;
    s.slices.forEach((c, i) => { if (i < Math.ceil(k * 12)) c.visible = true; });
    s.group.position.set(this.position.x, 0.12, this.position.z);
    if (!this.isPuppet) {
      for (const t of this.getSkillTargets(targets)) {
        if (s.hit.has(t) || t.isStructure) continue;
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        const dx = t.position.x - this.position.x, dz = t.position.z - this.position.z;
        if (Math.hypot(dx, dz) > cfg.radius + r) continue;
        // Góc của mục tiêu tính từ hướng mặt, quay theo chiều đuôi quét
        let rel = s.a0 - Math.atan2(dx, dz);
        rel = ((rel % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (rel > swept + 0.3 && k < 1) continue;
        s.hit.add(t);
        this.skillHit(t, cfg.damage);
        if (!t.isDead) {
          const d = new THREE.Vector3(dx, 0, dz);
          if (d.lengthSq() < 0.01) d.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
          t.knockback?.(d.normalize(), cfg.knockback, 4);
          t.applySlow?.(cfg.slow, cfg.slowDuration);
        }
        this.spawnHitInk(t.position);
        soundFX.playHitImpact(true);
        camera?.addShake?.(0.15);
      }
    }
    if (k >= 1 && s.timer >= cfg.sweepTime + 0.25) {
      this.scene.remove(s.group);
      disposeTree(s.group);
      this.sweep = null;
    } else if (k >= 1) {
      const fade = (s.timer - cfg.sweepTime) / 0.25;
      s.group.traverse(o => { if (o.material) o.material.opacity = 0.9 * (1 - fade); });
    }
  }

  // Bot né đường xé đất của Long Độn
  dodgeHazards() {
    const b = this.burrow;
    if (!b) return [];
    const cfg = K.DRAGON_Z;
    const left = horizontalDistance(this.position, b.end);
    const speed = cfg.distance / cfg.travelTime;
    return [lineHazard(b, this.position.clone(), b.dir, left, cfg.width / 2, speed)];
  }

  // ---------- VỆT MỰC & NỘI TẠI ----------
  dropInk(pos) {
    const cfg = K.Z;
    const mesh = new THREE.Group();
    // Vũng mực loang: vài đốm chồng lên nhau + ánh bóng + viền đỏ thẫm
    for (let i = 0; i < 3; i++) {
      const blob = flat(new THREE.Mesh(circleGeo, solidMat(this.fxInk, 0.88)), 0.04 + i * 0.002);
      const a = Math.random() * Math.PI * 2, d = Math.random() * cfg.inkRadius * 0.35;
      blob.position.x = Math.sin(a) * d; blob.position.z = Math.cos(a) * d;
      blob.scale.setScalar(cfg.inkRadius * (0.55 + Math.random() * 0.35));
      mesh.add(blob);
    }
    const gloss = flat(new THREE.Mesh(circleGeo, solidMat(this.fxGloss, 0.5)), 0.05);
    gloss.scale.set(cfg.inkRadius * 0.35, cfg.inkRadius * 0.15, 1);
    gloss.position.set(-0.3, 0.05, -0.2);
    const rim = flat(new THREE.Mesh(ringGeo, solidMat(this.fxEdge, 0.55)), 0.045);
    rim.scale.setScalar(cfg.inkRadius);
    mesh.add(gloss, rim);
    mesh.position.set(pos.x, 0, pos.z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(mesh);
    this.inks.push({ pos: new THREE.Vector3(pos.x, 0, pos.z), timer: cfg.inkDuration, mesh });
  }

  onOwnInk() {
    const r = K.Z.inkRadius;
    return this.inks.some(k => horizontalDistance(k.pos, this.position) <= r);
  }

  updateInks(dt, targets) {
    const cfg = K.Z;
    for (let i = this.inks.length - 1; i >= 0; i--) {
      const k = this.inks[i];
      k.timer -= dt;
      const a = Math.min(1, k.timer / 0.6);
      k.mesh.children.forEach((m) => { if (m.userData.op === undefined) m.userData.op = m.material.opacity; m.material.opacity = m.userData.op * a; });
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

  updateRage(dt) {
    if (this.isPuppet || this.isDead || this.isDragon) return;
    this.rageIdle += dt;
    if (this.rageIdle > K.RAGE.decayDelay && this.rage > 0) this.rage = Math.max(0, this.rage - K.RAGE.decayPerSecond * dt);
  }

  updateRegen(dt) {
    if (this.isPuppet || this.isDead) return;
    if (this.isSubmerged || this.onOwnInk()) {
      const before = this.health.current;
      this.health.restore(this.health.max * K.PASSIVE.regenPerSecond * dt);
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
  // Gợn sóng đỏ toả ra trên mặt đất (3 vòng nối nhau)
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

  // Cột mực phun thẳng lên (vỏ mực đen + lõi đỏ sáng), rồi đổ sụp xuống
  spawnGeyser(pos, height, radius) {
    const outer = new THREE.Mesh(geyserGeo, solidMat(this.fxInk, 0.92));
    const inner = new THREE.Mesh(geyserGeo, glowMat(this.fxBlood, 0.75));
    for (const m of [outer, inner]) { m.position.set(pos.x, 0, pos.z); this.scene.add(m); }
    this.addEffect(0.55, (k) => {
      const up = k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7 * 0.85;
      const h = Math.max(0.05, height * up);
      outer.scale.set(radius * (1 + k * 0.6), h, radius * (1 + k * 0.6));
      outer.position.y = h / 2;
      inner.scale.set(radius * 0.55, h * 1.05, radius * 0.55);
      inner.position.y = h / 2;
      outer.rotation.y += 0.25; inner.rotation.y -= 0.35;
      outer.material.opacity = 0.92 * (1 - k * k);
      inner.material.opacity = 0.75 * (1 - k);
    }, () => { for (const m of [outer, inner]) { this.scene.remove(m); m.material.dispose(); } });
  }

  // Gai đỏ đen trồi lên khỏi mặt đất rồi rút xuống
  spawnSpike(pos, h) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(coneGeo, solidMat(0x101016, 1));
    body.scale.set(0.45, h, 0.45);
    body.position.y = h / 2;
    const tip = new THREE.Mesh(coneGeo, glowMat(this.fxBlood, 0.9));
    tip.scale.set(0.2, h * 0.35, 0.2);
    tip.position.y = h * 0.85;
    g.add(body, tip);
    g.position.set(pos.x, -h, pos.z);
    g.rotation.set((Math.random() - 0.5) * 0.5, Math.random() * 3, (Math.random() - 0.5) * 0.5);
    this.scene.add(g);
    this.addEffect(0.7, (k) => {
      g.position.y = k < 0.15 ? -h + h * (k / 0.15) : k < 0.6 ? 0 : -h * ((k - 0.6) / 0.4);
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // Vòng gai quanh một điểm
  spawnSpikeRing(pos, radius, n, h) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
      this.spawnSpike(new THREE.Vector3(pos.x + Math.sin(a) * radius, 0, pos.z + Math.cos(a) * radius), h * (0.7 + Math.random() * 0.6));
    }
  }

  // Vết nứt đỏ phát sáng dọc đường Long Độn
  spawnCrack(start, end, width) {
    const len = horizontalDistance(start, end);
    if (len < 0.5) return;
    const mid = start.clone().add(end).multiplyScalar(0.5);
    const crack = flat(new THREE.Mesh(new THREE.PlaneGeometry(width * 0.35, len), glowMat(this.fxBlood, 0.8)), 0.06);
    const scorch = flat(new THREE.Mesh(new THREE.PlaneGeometry(width, len + 1), solidMat(this.fxInk, 0.75)), 0.05);
    for (const m of [crack, scorch]) {
      m.position.x = mid.x; m.position.z = mid.z;
      m.rotation.z = -Math.atan2(end.x - start.x, end.z - start.z);
      this.scene.add(m);
    }
    this.addEffect(1.2, (k) => {
      crack.material.opacity = 0.8 * (1 - k);
      scorch.material.opacity = 0.75 * (1 - k);
    }, () => { for (const m of [crack, scorch]) { this.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } });
  }

  // Cột xoáy đỏ đen khi hoá rồng: các lưỡi liềm xoáy bốc lên + tàn đỏ
  spawnTransformColumn(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0, pos.z);
    const layers = [];
    for (let i = 0; i < 6; i++) {
      const c = crescent(1.6, 2.6, i * 1.1, 2.2, 0.85, this.fxInk, this.fxBlood);
      c.position.y = 0.6 + i * 1.3;
      g.add(c);
      layers.push(c);
    }
    this.scene.add(g);
    for (let i = 0; i < 14; i++) this.spawnInkDrop(new THREE.Vector3(pos.x + (Math.random() - 0.5) * 4, 0.5, pos.z + (Math.random() - 0.5) * 4), i % 2 ? this.fxBlood : this.fxInk);
    this.addEffect(0.9, (k) => {
      layers.forEach((c, i) => {
        c.rotation.y += 0.35 + i * 0.03;
        c.scale.setScalar(1 + k * 1.2);
        c.position.y = 0.6 + i * 1.3 + k * 3;
        c.traverse(o => { if (o.material) o.material.opacity = 0.85 * (1 - k); });
      });
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // Tia lửa (chỉ skin có fxColors.spark): que sáng nhỏ bắn toé ra rồi rơi xuống
  spawnSparks(pos, n = 8, power = 1) {
    const color = this.fxSpark;
    if (color == null) return;
    for (let i = 0; i < n; i++) {
      const d = new THREE.Mesh(boxGeo, glowMat(color, 1));
      d.scale.set(0.07, 0.07, 0.38);
      d.position.set(pos.x, pos.y, pos.z);
      this.scene.add(d);
      const a = Math.random() * Math.PI * 2;
      const sp = (5 + Math.random() * 6) * power;
      const v = new THREE.Vector3(Math.sin(a) * sp, (3 + Math.random() * 5) * power, Math.cos(a) * sp);
      const life = 0.3 + Math.random() * 0.25;
      this.addEffect(life, (k) => {
        v.y -= 0.6;
        d.position.addScaledVector(v, 0.016);
        d.position.y = Math.max(0.05, d.position.y);
        d.lookAt(d.position.x + v.x, d.position.y + v.y, d.position.z + v.z);
        d.material.opacity = 1 - k;
      }, () => { this.scene.remove(d); d.material.dispose(); });
    }
  }

  // Bắn tung mực + giọt máu khi lặn xuống / trồi lên
  spawnSplash(pos, size, n = 10) {
    this.spawnSparks(new THREE.Vector3(pos.x, 0.5, pos.z), Math.round(n * 0.8), size / 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const d = this.makeDrop(i % 3 === 0 ? this.fxBlood : this.fxInk, 0.25 + Math.random() * 0.3);
      d.position.set(pos.x, 0.4, pos.z);
      const sp = size * (0.8 + Math.random() * 0.6);
      const vx = Math.sin(a) * sp, vz = Math.cos(a) * sp;
      let vy = 7 + Math.random() * 4;
      this.addEffect(0.65, (k) => {
        d.position.x += vx * 0.016; d.position.z += vz * 0.016;
        d.position.y = Math.max(0.05, d.position.y + vy * 0.016);
        vy -= 0.55;
        d.scale.setScalar((0.25 + 0.2 * (1 - k)) * (i % 3 === 0 ? 0.8 : 1));
      }, () => { this.scene.remove(d); d.material.dispose(); });
    }
  }

  makeDrop(color, s) {
    const ink = color === this.fxInk;
    // Skin Huyết Giáp: mực đen thành mảnh giáp sắt vụn (khối dẹt xoay ngẫu nhiên)
    const shard = ink && this.fxShards;
    const d = new THREE.Mesh(shard ? boxGeo : sphereGeo, ink ? solidMat(this.fxInk, 0.95) : glowMat(color, 0.9));
    d.scale.setScalar(s);
    if (shard) { d.scale.y *= 0.35; d.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); }
    this.scene.add(d);
    return d;
  }

  // Giọt mực bay lên tan dần
  spawnInkDrop(pos, color = this.fxInk) {
    const d = this.makeDrop(color, 0.18 + Math.random() * 0.14);
    d.position.copy(pos);
    this.addEffect(0.45, (k) => {
      d.position.y += 0.035;
      d.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(d); d.material.dispose(); });
  }

  // Trúng đòn: toé mực + tia đỏ ở mục tiêu
  spawnHitInk(pos) {
    const p = new THREE.Vector3(pos.x, 2.4, pos.z);
    for (let i = 0; i < 6; i++) this.spawnInkDrop(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.6)), i % 2 ? this.fxBlood : this.fxInk);
    this.spawnSparks(p, 6, 0.8);
    const flash = new THREE.Mesh(sphereGeo, glowMat(this.fxBlood, 0.8));
    flash.position.copy(p);
    this.scene.add(flash);
    this.addEffect(0.16, (k) => { flash.scale.setScalar(0.5 + k * 1.4); flash.material.opacity = 0.8 * (1 - k); },
      () => { this.scene.remove(flash); flash.material.dispose(); });
  }

  // Vệt cào mực trước mặt khi đánh thường (đòn 4 / dạng rồng to hơn)
  spawnSlash(finisher) {
    const reach = this.kit.M1.reach;
    const g = new THREE.Group();
    g.position.set(this.position.x, 2.2 * this.scaleNow, this.position.z);
    g.rotation.y = this.facingAngle;
    const sz = (finisher ? 1.25 : 1) * (this.isDragon ? 1.5 : 1);
    const c = crescent(reach * 0.45, reach * 0.95, -Math.PI / 2 - 0.9, 1.8, 0.9, this.fxInk, this.fxBlood); // tâm vệt ở phía trước mặt (theta = -PI/2)
    c.rotation.x = finisher ? 0 : (this.comboIndex % 2 ? 0.5 : -0.5);
    c.scale.setScalar(sz);
    g.add(c);
    this.scene.add(g);
    this.addEffect(0.16, (k) => {
      c.rotation.y = -0.6 + k * 1.2;
      c.traverse(o => { if (o.material) o.material.opacity = 0.9 * (1 - k); });
    }, () => { this.scene.remove(g); disposeTree(g); });
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    const cfg = K.Z;
    if (!this.isDead) {
      if (this.submergeTimer > 0) {
        this.submergeTimer -= dt;
        // Nhả mực theo đường đi + gợn sóng đỏ nhỏ (phe địch chỉ thấy dấu này)
        this.inkTimer -= dt;
        if (this.inkTimer <= 0) { this.inkTimer = cfg.inkInterval; this.dropInk(this.position); }
        this.rippleCd -= dt;
        if (this.rippleCd <= 0) { this.rippleCd = 0.22; this.spawnRipple(this.position.clone().setY(0), 2.2, 0.45, this.fxBlood); }
        if (this.submergeTimer <= 0) { this.submergeTimer = 0.0001; this.surface(targets); }
      }
      if (this.dragonTimer > 0) {
        this.dragonTimer -= dt;
        // Hào quang rồng: tàn đỏ đen bốc lên
        this.auraCd -= dt;
        if (this.auraCd <= 0) {
          this.auraCd = 0.07;
          const a = Math.random() * Math.PI * 2;
          this.spawnInkDrop(new THREE.Vector3(this.position.x + Math.sin(a) * 2, 1 + Math.random() * 4, this.position.z + Math.cos(a) * 2), Math.random() < 0.5 ? this.fxBlood : this.fxInk);
        }
        if (this.dragonTimer <= 0 && !this.isPuppet) {
          this.endDragon();
          this.spawnSplash(this.position.clone().setY(0), 2.5, 10);
        }
      }
      this.updateSpin(dt, targets, camera);
      this.updateBurrow(dt, targets, camera);
      this.updateSweep(dt, targets, camera);
      this.updateRage(dt);
      this.updateRegen(dt);
    }
    this.updateInks(dt, targets);

    // Chìm xuống dưới đất khi lặn / Long Độn (chỉ thấy đôi mắt đỏ), trồi lên khi hết
    const under = this.isSubmerged || !!this.burrow;
    const sinkGoal = under ? -7.4 * this.scaleNow : 0; // đủ sâu để cả mang trên đầu cũng chìm (rồng to hơn -> chìm sâu hơn)
    this.sinkY += (sinkGoal - this.sinkY) * Math.min(1, dt * (under ? 16 : 18));
    if (this.lurkEyes) this.lurkEyes.visible = this.isSubmerged;
    if (this.blades) {
      this.blades.visible = this.isSpinning;
      if (this.isSpinning) {
        this.blades.rotation.y -= dt * 13;
        this.blades.children.forEach((b, i) => { b.scale.setScalar(0.9 + 0.12 * Math.sin(this.animTime * 20 + i)); });
      }
    }
    // To dần lên khi hoá rồng / nhỏ lại khi hết
    const scaleGoal = this.isDragon ? K.C.scale : 1;
    this.scaleNow += (scaleGoal - this.scaleNow) * Math.min(1, dt * 8);
    if (this.root) this.root.scale.setScalar(this.scaleNow);
    if (this.eyeMat) this.eyeMat.emissiveIntensity = this.isDragon ? 1.6 + 0.4 * Math.sin(this.animTime * 10) : 1.0;
    if (this.veinMat && this.isDragon) this.veinMat.emissiveIntensity = 1.0 + 0.6 * Math.abs(Math.sin(this.animTime * 6));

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
    // Xoáy / lao / quật đuôi: cả người quay tít, tay dang ra
    if (this.isSpinning || this.xDash || this.sweep) {
      this.spinAngle += dt * (this.sweep ? 22 : 20);
      this.root.rotation.y = this.spinAngle;
      if (this.leftShoulder) this.leftShoulder.rotation.z = -1.3;
      if (this.rightShoulder) this.rightShoulder.rotation.z = 1.3;
      this.armsSpread = true;
    } else if (this.armsSpread) {
      this.armsSpread = false;
      if (this.leftShoulder) this.leftShoulder.rotation.z = 0;
      if (this.rightShoulder) this.rightShoulder.rotation.z = 0;
    }
    // Mang phập phồng, đuôi đong đưa (rồng: mạnh hơn)
    const t = this.animTime;
    const big = this.isDragon ? 1.6 : 1;
    (this.gills || []).forEach((g, i) => { g.scale.y = 1 + 0.12 * big * Math.sin(t * 5 * big + i); });
    (this.tailSegs || []).forEach((s, i) => { s.rotation.y = Math.sin(t * (this.isMoving ? 9 : 3) - i * 0.6) * (0.12 + i * 0.05) * big; });
  }

  // ---------- CHƠI QUA MẠNG ----------
  netExt() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return { sm: r2(this.submergeTimer), sp: r2(this.spinTimer), rg: Math.round(this.rage), dr: r2(this.dragonTimer) };
  }

  applyNetExt(ext) {
    const sm = ext.sm ?? 0;
    if (sm <= 0 && this.submergeTimer > 0) this.surface(); // chủ phòng báo đã trồi lên -> vẽ cột mực
    else this.submergeTimer = sm;
    if (!this.xDash) this.spinTimer = ext.sp ?? 0;
    this.rage = ext.rg ?? 0;
    const dr = ext.dr ?? 0;
    if (dr > 0 && this.kit === AXOLOTL_SKILLS) this.enterDragon();
    else if (dr <= 0 && this.kit !== AXOLOTL_SKILLS) this.endDragon();
    this.dragonTimer = dr;
  }

  // Gửi kèm khi tung chiêu: đang là rồng hay không -> khách diễn lại đúng chiêu (thường / rồng)
  netCastState() {
    return { dr: this.isDragon ? 1 : 0 };
  }

  applyNetCastState(v) {
    if (!v) return;
    if (v.dr && this.kit === AXOLOTL_SKILLS) this.enterDragon();
    else if (!v.dr && this.kit !== AXOLOTL_SKILLS) this.endDragon();
  }
}
