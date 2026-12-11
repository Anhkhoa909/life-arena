import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { FLAME_SKILLS, FLAME_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace } from './modelParts.js';
import { lineHazard } from './hazards.js';

// ========================================================
// TƯỚNG 8: HỎA QUYỀN · VIÊM LONG QUYỀN SƯ (đấu sĩ đấm lửa, người dùng chọn)
//  Nội tại Nhiệt Huyết : đánh trúng tăng nhiệt; >= nửa thanh thì đòn đánh thường đốt cháy;
//                        đầy thanh -> QUÁ NHIỆT: sát thương x2 nhưng tự đốt máu; hết thì nguội 3s
//  Z - Hỏa Long Xung   : lao tới đấm lửa
//  X - Xả Nhiệt        : nổ lửa quanh người, càng nhiều nhiệt càng đau; xả sạch nhiệt (tắt quá nhiệt)
//  C - Viêm Long Quyền : rồng lửa bay thẳng, đốt cháy; nhiệt lên đầy -> quá nhiệt ngay
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

const FLAME_PALETTES = {
  // 10/12/2026 làm lại (áo xanh than + mảng cam trông như vest cà vạt): áo võ đỏ sẫm cho cả 2 phe,
  // màu phe nằm ở đai lưng (band)
  blue: { torso: 0x6e1a12, legs: 0x1c1618, accent: 0xff8a2e, accentEmissive: 0x6e2a00, skin: 0xf5cd30, band: 0x2f8fff },
  red: { torso: 0x6e1a12, legs: 0x1c1618, accent: 0xff8a2e, accentEmissive: 0x6e2a00, skin: 0xf5cd30, band: 0xff3b3b }
};

const FIRE = 0xff7a1a;
const FIRE_HOT = 0xffd24a;
const EMBER = 0xff3a10;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 40);
const circleGeo = new THREE.CircleGeometry(1, 36);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
// Jackpot (skin Abihinho): cột sáng (trụ hở đáy) + phỉnh / đồng xu dẹt
const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true);
beamGeo.translate(0, 0.5, 0);
const chipGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14);
const SHARED = new Set([boxGeo, ringGeo, circleGeo, sphereGeo, beamGeo, chipGeo]);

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

export class FlameFist extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Fogo',
      ...opts,
      kit: FLAME_SKILLS,
      stats: FLAME_STATS,
      championId: 'flame',
      palette: FLAME_PALETTES[team] || FLAME_PALETTES.blue
    });
    this.heat = 0;
    this.heatIdle = 0;          // bao lâu chưa đánh trúng ai (nguội dần sau decayDelay)
    this.overheatTimer = 0;     // > 0: đang quá nhiệt
    this.coolTimer = 0;         // > 0: vừa hết quá nhiệt, không tăng nhiệt
    this.selfBurnTick = 0;
    this.burns = [];            // { target, timer, tick, dps, fx }
    this.rush = null;           // { timer, start, end, dir, hit:Set }
    this.dragons = [];          // rồng lửa đang bay
    this.effects = [];
    this.emberCd = 0;
    this.lastPunchTarget = null;
  }

  // ---------- MÔ HÌNH (làm lại 10/12/2026): tóc lửa vuốt ngược đỏ -> vàng, băng đô đen, áo võ không tay đỏ sẫm
  // viền cam hở ngực, đai màu phe thắt nút, tay trần quấn băng, nắm đấm bốc lửa theo nhiệt, sẹo trên mặt ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;
    const hairMat = stdMat(this, 0xb8260f, { roughness: 0.55 });
    const hairMid = stdMat(this, 0xff5a14, { emissive: 0x5a1400, roughness: 0.5 });
    const hairTip = stdMat(this, 0xffc23a, { emissive: 0x7a4200, roughness: 0.45 });
    const headbandMat = stdMat(this, 0x17110f, { roughness: 0.7 });
    const bandMat = stdMat(this, P.band, { roughness: 0.6 });
    const wrapMat = stdMat(this, 0xf0e2c8, { roughness: 0.9 });
    const wrapRed = stdMat(this, 0xb3261a, { roughness: 0.8 });
    const darkMat = stdMat(this, 0x17110f, { roughness: 0.8 });
    const giMat = stdMat(this, P.torso, { roughness: 0.85 });
    const trimMat = stdMat(this, 0xff9a2e, { emissive: 0x5a2400, roughness: 0.5 });
    const skinMat = stdMat(this, P.skin, { roughness: 0.4 });

    // Bỏ huy hiệu ngực mặc định (mảng cam giữa ngực trông như cà vạt)
    const crest = this.torso.children.find(c => c.geometry?.parameters?.width === 0.8 && c.geometry.parameters.depth === 0.08);
    if (crest) crest.visible = false;

    addFace(this, this.head, { eye: 0x1a0a04, brow: 0x2a0a04, mouth: 0x5a1a10, mood: 'fierce' });
    const scarMat = new THREE.MeshBasicMaterial({ color: 0xa8682a });
    this.materials.push(scarMat);
    const scar = box(this.head, scarMat, 0.06, 0.42, 0.03, 0.42, 0.02, 0.648); // vết sẹo chéo qua mắt phải
    scar.rotation.z = 0.45;

    // Tóc lửa: chỏm tóc + gáy, rồi 3 hàng gai vuốt ngược ra sau, mỗi gai đỏ -> thân cam -> đầu vàng
    box(this.head, hairMat, 1.36, 0.2, 1.36, 0, 0.7, 0);
    box(this.head, hairMat, 1.36, 0.95, 0.24, 0, 0.25, -0.58);
    for (const s of [-1, 1]) box(this.head, hairMat, 0.14, 0.5, 0.9, s * 0.64, 0.42, -0.15); // tóc mai
    const rows = [{ z: 0.42, h: 0.85, n: 4, r: 0.3 }, { z: 0.02, h: 1.15, n: 4, r: 0.32 }, { z: -0.4, h: 1.3, n: 3, r: 0.34 }];
    rows.forEach((r, ri) => {
      for (let i = 0; i < r.n; i++) {
        const x = (i - (r.n - 1) / 2) * 0.38;
        const spike = new THREE.Group();
        spike.position.set(x, 0.72, r.z);
        spike.rotation.set(-0.4 - ri * 0.12, 0, -x * 0.5);
        const h = r.h * (0.85 + ((i + ri) % 2) * 0.25);
        const base = new THREE.Mesh(new THREE.ConeGeometry(r.r, h, 4), hairMat);
        base.position.y = h / 2;
        const mid = new THREE.Mesh(new THREE.ConeGeometry(r.r * 0.6, h * 0.55, 4), hairMid);
        mid.position.y = h * 0.64;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(r.r * 0.3, h * 0.3, 4), hairTip);
        tip.position.y = h * 0.93;
        spike.add(base, mid, tip);
        this.head.add(spike);
      }
    });
    // Băng đô đen + 2 đuôi băng bay sau gáy
    box(this.head, headbandMat, 1.4, 0.2, 1.4, 0, 0.42, 0);
    for (const s of [-1, 1]) {
      const tail = box(this.head, headbandMat, 0.16, 0.7, 0.06, s * 0.2, 0.15, -0.78);
      tail.rotation.x = 0.55;
      tail.rotation.z = s * 0.3;
    }

    // Áo võ không tay hở ngực: khoảng ngực trần hình chữ V + 2 viền cam chạy chéo
    // (cổ áo mở rộng từ vai, viền ngắn chụm lại trên đai - tránh trông như 2 dây đeo quần)
    box(this.torso, skinMat, 1.05, 0.5, 0.04, 0, 0.72, 0.51);
    box(this.torso, skinMat, 0.7, 0.4, 0.04, 0, 0.3, 0.51);
    box(this.torso, skinMat, 0.36, 0.3, 0.04, 0, -0.02, 0.51);
    for (const s of [-1, 1]) {
      const trim = box(this.torso, trimMat, 0.2, 1.3, 0.06, s * 0.4, 0.42, 0.53);
      trim.rotation.z = s * 0.5;
    }
    // Đai màu phe to bản, nút thắt trước bụng + 2 đuôi đai buông xuống
    box(this.torso, bandMat, 2.08, 0.36, 1.08, 0, -0.75, 0);
    box(this.torso, bandMat, 0.36, 0.3, 0.12, 0.3, -0.75, 0.56);
    for (const s of [-1, 1]) {
      const end = box(this.torso, bandMat, 0.16, 0.7, 0.06, 0.3 + s * 0.1, -1.2, 0.58);
      end.rotation.z = s * 0.2;
    }

    // Tay trần (áo không tay): bắp tay da, vai áo ngắn, cẳng tay quấn băng có vạch đỏ
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, giMat, 1.06, 0.4, 1.06, 0, 0.8, 0);
      box(arm, skinMat, 1.02, 1.05, 1.02, 0, 0.08, 0);
      box(arm, wrapMat, 1.06, 0.5, 1.06, 0, -0.68, 0);
      box(arm, wrapRed, 1.08, 0.1, 1.08, 0, -0.5, 0);
    }
    // Ống quần quấn băng + dép đen
    for (const shin of [this.leftShin, this.rightShin]) {
      box(shin, wrapMat, 1.06, 0.3, 1.06, 0, -0.08, 0);
      box(shin, darkMat, 1.06, 0.24, 1.06, 0, -0.38, 0);
      box(shin, darkMat, 1.02, 0.2, 0.4, 0, -0.42, 0.62);
    }

    // Nắm đấm quấn băng + ngọn lửa nhỏ quanh đốt tay (to & sáng theo nhiệt - xem update)
    this.fistGlows = [];
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, wrapMat, 1.1, 0.55, 1.1, 0, -1.22, 0);
      box(arm, wrapRed, 1.12, 0.08, 1.12, 0, -1.02, 0);
      const flames = new THREE.Group();
      flames.position.y = -1.25;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 5), glowMat(i % 2 ? this.fxFire : this.fxHot, 0.1));
        f.geometry.translate(0, 0.35, 0); // gốc lửa ở đốt tay, lửa vươn ra ngoài
        f.position.set(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5);
        f.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9);
        flames.add(f);
      }
      arm.add(flames);
      this.fistGlows.push(flames);
    }

    // Quầng lửa bao quanh người khi quá nhiệt
    this.aura = new THREE.Mesh(sphereGeo, glowMat(this.fxEmber, 0));
    this.aura.position.y = 3.0;
    this.aura.scale.set(2.4, 3.2, 2.4);
    this.aura.visible = false;
    this.group.add(this.aura);
  }

  // ---------- MÀU HIỆU ỨNG (skin đổi được qua skin.fxColors; rồng lửa: fxColors.dragon) ----------
  get fxFire() { return this.skin?.fxColors?.fire ?? FIRE; }
  get fxHot() { return this.skin?.fxColors?.hot ?? FIRE_HOT; }
  get fxEmber() { return this.skin?.fxColors?.ember ?? EMBER; }

  // ---------- NỘI TẠI: NHIỆT HUYẾT ----------
  get isOverheated() {
    return this.overheatTimer > 0 && !this.isDead;
  }

  get damageMultiplier() {
    return this.isOverheated ? FLAME_SKILLS.PASSIVE.overheatMultiplier : 1;
  }

  // Thanh nhiệt hiện ở góc ô chiêu X (Xả Nhiệt)
  get stackCount() {
    return Math.floor(this.heat);
  }

  get stackSlot() {
    return 'X';
  }

  addHeat(n) {
    const P = FLAME_SKILLS.PASSIVE;
    this.heatIdle = 0;
    if (this.isOverheated || this.coolTimer > 0 || this.isPuppet) return;
    this.heat = Math.min(P.maxHeat, this.heat + n);
    if (this.heat >= P.maxHeat) this.startOverheat();
  }

  startOverheat() {
    const P = FLAME_SKILLS.PASSIVE;
    this.heat = P.maxHeat;
    this.coolTimer = 0;
    this.overheatTimer = P.overheatSeconds;
    this.selfBurnTick = 0;
    this.spawnBlast(this.position.clone(), 3.2, this.fxHot, 0.4);
    soundFX.playFierceRoar();
  }

  endOverheat() {
    this.overheatTimer = 0;
    this.heat = 0;
    this.coolTimer = FLAME_SKILLS.PASSIVE.cooldownSeconds;
  }

  // Đốt cháy: sát thương theo thời gian (chủ phòng tính), làm mới nếu đang cháy
  applyBurn(target, seconds, dps = FLAME_SKILLS.PASSIVE.burnDps) {
    if (!target || target.isDead || target.isStructure) return;
    const b = this.burns.find(x => x.target === target);
    if (b) { b.timer = Math.max(b.timer, seconds); b.dps = Math.max(b.dps, dps); return; }
    const fx = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 5), glowMat(i % 2 ? this.fxFire : this.fxHot, 0.85));
      const a = (i / 4) * Math.PI * 2;
      f.position.set(Math.sin(a) * 0.7, 0, Math.cos(a) * 0.7);
      fx.add(f);
    }
    this.scene.add(fx);
    this.burns.push({ target, timer: seconds, tick: 0.5, dps, fx });
  }

  updateBurns(dt) {
    for (let i = this.burns.length - 1; i >= 0; i--) {
      const b = this.burns[i];
      b.timer -= dt;
      b.tick -= dt;
      const t = b.target;
      if (b.tick <= 0) {
        b.tick += 0.5;
        if (!this.isPuppet && !t.isDead) t.takeDamage(b.dps * 0.5 * this.damageMultiplier, 'burn', this);
      }
      b.fx.position.set(t.position.x, t.position.y + 1.2, t.position.z);
      b.fx.visible = !this.world || this.world.canSee(this.team, t);
      b.fx.rotation.y += dt * 4;
      b.fx.children.forEach((f, k) => { f.scale.y = 0.8 + 0.4 * Math.abs(Math.sin(this.animTime * 12 + k)); });
      if (b.timer <= 0 || t.isDead) {
        this.scene.remove(b.fx);
        disposeTree(b.fx);
        this.burns.splice(i, 1);
      }
    }
  }

  // Trúng 1 mục tiêu: thêm nhiệt; đòn đánh thường khi nhiệt cao thì đốt cháy
  onHit(target, heat, basic) {
    if (!target || target.isStructure) return;
    const P = FLAME_SKILLS.PASSIVE;
    if (basic && (this.heat >= P.burnAt || this.isOverheated)) this.applyBurn(target, P.burnSeconds);
    this.addHeat(heat);
  }

  // Gây sát thương bằng chiêu (tính quá nhiệt)
  strike(target, base, kind = 'skill') {
    return target.takeDamage(Math.round(base * this.damageMultiplier), kind, this);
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
    if (key === 'Z') return this.castDash(aimPoint, vfx, camera);
    if (key === 'X') return this.castVent(vfx, targets, camera);
    if (key === 'C') return this.castDragon(aimPoint, vfx, camera);
    return false;
  }

  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  get isBusy() {
    return super.isBusy || !!this.rush;
  }

  cancelActions() {
    super.cancelActions();
    this.rush = null;
  }

  die(killer = null) {
    super.die(killer);
    this.resetHeat();
  }

  respawn() {
    super.respawn();
    this.resetHeat();
  }

  resetHeat() {
    this.heat = 0;
    this.overheatTimer = 0;
    this.coolTimer = 0;
    this.rush = null;
  }

  // ---------- ĐÁNH THƯỜNG: đấm lửa (lớp gốc tính trúng) ----------
  // damageAgainst: lớp gốc gọi đúng lúc chọn được mục tiêu -> nhớ lại để thêm nhiệt / đốt cháy
  damageAgainst(target) {
    this.lastPunchTarget = target;
    return 1;
  }

  punch(vfx, targets) {
    const starting = this.canAct && !this.isPunching && !this.isDashing && !this.isLeaping && this.attackCooldown <= 0 && !this.isParalyzed;
    this.lastPunchTarget = null;
    const combo = this.comboIndex;
    const hit = super.punch(vfx, targets);
    if (starting) this.spawnPunchFlame(combo === 3);
    if (hit && this.lastPunchTarget) this.onHit(this.lastPunchTarget, FLAME_SKILLS.PASSIVE.heatPerHit, true);
    return hit;
  }

  // ---------- Z: HỎA LONG XUNG - lao tới đấm ----------
  castDash(aim, vfx, camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = FLAME_SKILLS.Z;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    const start = this.position.clone().setY(0);
    const dist = this.isMobilityLocked ? 0 : cfg.range;
    const end = start.clone().addScaledVector(dir, dist);
    this.world?.clampToBounds(end, this.hitRadius);
    this.rush = { timer: 0, start, end, dir, hit: new Set(), trailCd: 0 };
    this.castPoseTimer = cfg.dashTime + 0.1;
    this.isGrounded = true;
    this.jumpVelocity = 0;
    soundFX.playDash();
    camera?.addShake?.(0.08);
    return true;
  }

  updateDash(dt, vfx, targets, camera) {
    const d = this.rush;
    if (!d) return;
    const cfg = FLAME_SKILLS.Z;
    d.timer += dt;
    const k = Math.min(1, d.timer / cfg.dashTime);
    this.position.lerpVectors(d.start, d.end, k);
    this.position.y = 0;
    d.trailCd -= dt;
    if (d.trailCd <= 0) { d.trailCd = 0.03; this.spawnEmber(this.position.clone().setY(2.5), this.fxFire, 0.9); }
    // Trúng mọi kẻ địch trên đường lao (mỗi kẻ 1 lần)
    for (const t of this.getSkillTargets(targets)) {
      if (d.hit.has(t) || t.isStructure) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(this.position, t.position) > cfg.hitRadius + r) continue;
      d.hit.add(t);
      this.strike(t, cfg.damage, 'skill');
      if (!t.isDead) t.knockback?.(d.dir, cfg.knockback, 0);
      this.onHit(t, cfg.heat, false);
      this.spawnBlast(t.position.clone(), 1.8, this.fxHot, 0.25);
      if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.6));
      soundFX.playHitImpact(true);
      camera?.addShake?.(0.15);
    }
    if (k >= 1) this.rush = null;
  }

  // ---------- X: XẢ NHIỆT ----------
  castVent(vfx, targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = FLAME_SKILLS.X;
    const dmg = cfg.damage + cfg.damagePerHeat * this.heat;
    for (const t of this.getSkillTargets(targets)) {
      if (t.isStructure) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(this.position, t.position) > cfg.radius + r) continue;
      this.strike(t, dmg, 'skill');
      if (!t.isDead) t.applySlow?.(cfg.slow, cfg.slowDuration);
    }
    const big = this.heat / FLAME_SKILLS.PASSIVE.maxHeat;
    this.spawnBlast(this.position.clone(), cfg.radius, big > 0.6 ? this.fxHot : this.fxFire, 0.45);
    if (this.skin?.fxColors?.jackpot) this.spawnJackpot(this.position.clone(), cfg.radius, big);
    // Xả sạch nhiệt: đang quá nhiệt thì tắt luôn (và vào nguội); chưa quá nhiệt thì chỉ về 0
    if (this.isOverheated) this.endOverheat();
    else this.heat = 0;
    this.castPoseTimer = 0.25;
    soundFX.playEarthStomp();
    camera?.addShake?.(0.2 + 0.2 * big);
    return true;
  }

  // ---------- C: VIÊM LONG QUYỀN - rồng lửa bay thẳng ----------
  buildDragon() {
    const g = new THREE.Group();
    const head = new THREE.Group();
    g.add(head);
    const D = this.skin?.fxColors?.dragon ?? {};
    const hot = solidMat(D.hot ?? 0xffb020, 1);    // màu đặc: cộng sáng trên nền tối bị cháy thành trắng
    const fire = solidMat(D.fire ?? 0xff5a10, 1);
    const dark = solidMat(D.dark ?? 0x7a1000, 1);
    const eyeMat = solidMat(D.eye ?? 0xfff27a, 1);
    part(head, fire, 1.6, 1.1, 2.0, 0, 0, 0);          // sọ
    part(head, hot, 1.2, 0.5, 1.4, 0, -0.1, 1.2);      // mõm trên
    const jaw = part(head, fire, 1.0, 0.3, 1.3, 0, -0.65, 1.0);
    jaw.rotation.x = 0.35;
    for (const s of [-1, 1]) {
      part(head, eyeMat, 0.24, 0.18, 0.1, s * 0.45, 0.25, 0.95);             // mắt
      const horn = part(head, hot, 0.18, 1.1, 0.18, s * 0.5, 0.75, -0.5);
      horn.rotation.x = -0.8;
      const whisker = part(head, hot, 0.08, 0.08, 1.4, s * 0.6, -0.2, 1.6);
      whisker.rotation.y = s * 0.4;
    }
    // Thân: các đốt lửa nhỏ dần nối sau đầu (vị trí cập nhật theo đường uốn lượn)
    const segs = [];
    const halo = glowMat(this.fxFire, 0.25);
    for (let i = 0; i < 12; i++) {
      const sz = 0.95 - i * 0.055;
      const seg = new THREE.Mesh(sphereGeo, i % 3 === 0 ? dark : (i % 2 ? fire : hot));
      seg.scale.set(sz, sz * 0.85, sz * 1.2);
      // Gai lưng + quầng lửa mờ quanh đốt
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 4), hot);
      spike.position.y = 0.85;
      seg.add(spike);
      const glow = new THREE.Mesh(sphereGeo, halo);
      glow.scale.setScalar(1.35);
      seg.add(glow);
      g.add(seg);
      segs.push(seg);
    }
    return { group: g, head, segs };
  }

  castDragon(aim, vfx, camera) {
    if (!this.beginCast('C')) return false;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.3;
    const origin = this.position.clone().setY(0);
    const d = this.buildDragon();
    d.group.position.copy(origin).setY(2.6);
    this.scene.add(d.group);
    this.dragons.push({ ...d, dir, origin, traveled: 0, hit: new Set(), time: 0 });
    // Nhiệt lên đầy -> quá nhiệt ngay (đang quá nhiệt thì làm mới thời gian)
    if (!this.isPuppet) this.startOverheat();
    this.spawnBlast(origin.clone().addScaledVector(dir, 1.5), 2.2, this.fxHot, 0.3);
    soundFX.playFierceRoar();
    camera?.addShake?.(0.25);
    return true;
  }

  updateDragons(dt, vfx, targets, camera) {
    const cfg = FLAME_SKILLS.C;
    for (let i = this.dragons.length - 1; i >= 0; i--) {
      const dr = this.dragons[i];
      dr.time += dt;
      dr.traveled = Math.min(cfg.length, dr.traveled + cfg.speed * dt);
      const side = new THREE.Vector3(dr.dir.z, 0, -dr.dir.x);
      const at = (along) => dr.origin.clone().addScaledVector(dr.dir, along)
        .addScaledVector(side, Math.sin(along * 0.6 - dr.time * 10) * 0.6);
      const hp = at(dr.traveled);
      dr.head.position.set(hp.x - dr.group.position.x, 0.3, hp.z - dr.group.position.z);
      dr.head.rotation.y = Math.atan2(dr.dir.x, dr.dir.z);
      dr.segs.forEach((seg, k) => {
        const p = at(Math.max(0, dr.traveled - 0.95 * (k + 1)));
        seg.position.set(p.x - dr.group.position.x, 0.2 + Math.sin(dr.time * 12 + k) * 0.25, p.z - dr.group.position.z);
      });
      if (Math.random() < 0.6) this.spawnEmber(hp.clone().setY(2.8), Math.random() < 0.5 ? this.fxFire : this.fxHot, 1.2);

      // Trúng mọi kẻ địch trong dải (mỗi kẻ 1 lần) khi đầu rồng lướt qua
      for (const t of this.getSkillTargets(targets)) {
        if (dr.hit.has(t) || t.isStructure) continue;
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        const tx = t.position.x - dr.origin.x, tz = t.position.z - dr.origin.z;
        const along = tx * dr.dir.x + tz * dr.dir.z;
        if (along < -r || along > dr.traveled + r) continue;
        if (Math.abs(tx * dr.dir.z - tz * dr.dir.x) > cfg.width / 2 + r) continue;
        dr.hit.add(t);
        this.strike(t, cfg.damage, 'ult');
        this.applyBurn(t, cfg.burnSeconds);
        this.spawnBlast(t.position.clone(), 2.0, this.fxHot, 0.3);
        if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.6));
        soundFX.playHitImpact(true);
        camera?.addShake?.(0.2);
      }
      if (dr.traveled >= cfg.length) {
        this.spawnBlast(hp.clone(), 2.6, this.fxFire, 0.35);
        this.scene.remove(dr.group);
        disposeTree(dr.group);
        this.dragons.splice(i, 1);
      }
    }
  }

  // Bot né rồng lửa
  dodgeHazards() {
    const cfg = FLAME_SKILLS.C;
    return this.dragons.map(dr => {
      const p = dr.origin.clone().addScaledVector(dr.dir, dr.traveled);
      return lineHazard(dr, p, dr.dir, cfg.length - dr.traveled, cfg.width / 2, cfg.speed);
    });
  }

  // ---------- HIỆU ỨNG ----------
  // Vòng lửa nổ toả ra
  spawnBlast(pos, radius, color, duration) {
    const floor = new THREE.Mesh(circleGeo, glowMat(color, 0.45));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(pos.x, 0.07, pos.z);
    const ring = new THREE.Mesh(ringGeo, glowMat(this.fxHot, 0.9));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.1, pos.z);
    const dome = new THREE.Mesh(sphereGeo, glowMat(color, 0.35));
    dome.position.set(pos.x, 0.5, pos.z);
    this.scene.add(floor, ring, dome);
    for (let i = 0; i < 8; i++) this.spawnEmber(new THREE.Vector3(pos.x + (Math.random() - 0.5) * radius, 0.8, pos.z + (Math.random() - 0.5) * radius), i % 2 ? this.fxFire : this.fxHot, 1.4);
    this.addEffect(duration, (k) => {
      const r = radius * (0.3 + 0.7 * Math.sqrt(k));
      floor.scale.setScalar(r);
      ring.scale.setScalar(r);
      dome.scale.set(r, r * 0.5, r);
      floor.material.opacity = 0.45 * (1 - k);
      ring.material.opacity = 0.9 * (1 - k * k);
      dome.material.opacity = 0.35 * (1 - k);
    }, () => { for (const m of [floor, ring, dome]) { this.scene.remove(m); m.material.dispose(); } });
  }

  // Skin Abihinho - "Jackpot": tia lửa vàng bắn thẳng lên trời, rồi phỉnh đỏ / đen & đồng vàng rơi lả tả
  // xuống khắp vùng Xả Nhiệt (chỉ là hình ảnh; nhiệt càng cao tia càng to, rơi càng nhiều)
  spawnJackpot(pos, radius, big) {
    const w = 0.55 + 0.6 * big;
    const beam = new THREE.Mesh(beamGeo, glowMat(this.fxHot, 0.8));
    const core = new THREE.Mesh(beamGeo, glowMat(0xffffff, 0.9));
    beam.position.set(pos.x, 0, pos.z);
    core.position.copy(beam.position);
    this.scene.add(beam, core);
    this.addEffect(0.7, (k) => {
      const up = Math.min(1, k / 0.18);            // vút lên rất nhanh
      const fade = k < 0.35 ? 1 : 1 - (k - 0.35) / 0.65;
      beam.scale.set(w * (1 + 0.3 * k), 26 * up, w * (1 + 0.3 * k));
      core.scale.set(w * 0.2 * fade, 26 * up, w * 0.2 * fade);
      beam.material.opacity = 0.8 * fade;
      core.material.opacity = 0.6 * fade;
    }, () => { for (const m of [beam, core]) { this.scene.remove(m); m.material.dispose(); } });

    const colors = [0xffc83d, 0xffc83d, 0xd41c34, 0xd41c34, 0x1c1c24];
    const n = Math.round(10 + 18 * big);
    for (let i = 0; i < n; i++) {
      const mat = solidMat(colors[i % colors.length], 1);
      const chip = new THREE.Mesh(chipGeo, mat);
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * radius;
      const gx = pos.x + Math.sin(a) * rr, gz = pos.z + Math.cos(a) * rr;
      const y0 = 13 + Math.random() * 5;
      const delay = 0.12 + Math.random() * 0.35;     // bắt đầu rơi sau khi tia bắn lên
      const fall = 0.4 + Math.random() * 0.15;
      const spin = (Math.random() - 0.5) * 0.5, tilt = Math.random() * 3;
      chip.position.set(gx, y0, gz);
      chip.visible = false;
      chip.scale.setScalar(0.8 + 0.4 * Math.random());
      this.scene.add(chip);
      const total = delay + fall + 0.45;
      this.addEffect(total, (k) => {
        const t = k * total - delay;
        if (t < 0) return;
        chip.visible = true;
        const f = Math.min(1, t / fall);
        chip.position.y = THREE.MathUtils.lerp(y0, 0.12, f * f);
        if (f < 1) { chip.rotation.x = tilt + t * 9; chip.rotation.z += spin; }
        else { chip.rotation.x = 0; chip.rotation.z = 0; mat.opacity = Math.max(0, 1 - (t - fall) / 0.45); }
      }, () => { this.scene.remove(chip); mat.dispose(); });
    }
  }

  // Tàn lửa bay lên
  spawnEmber(pos, color, size = 1) {
    const e = new THREE.Mesh(boxGeo, glowMat(color, 0.9));
    e.scale.setScalar(0.22 * size);
    e.position.copy(pos);
    this.scene.add(e);
    const vx = (Math.random() - 0.5) * 1.5, vz = (Math.random() - 0.5) * 1.5;
    this.addEffect(0.5, (k) => {
      e.position.y += 0.06;
      e.position.x += vx * 0.016;
      e.position.z += vz * 0.016;
      e.rotation.y += 0.2;
      e.scale.setScalar(0.22 * size * (1 - k));
      e.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(e); e.material.dispose(); });
  }

  // Lửa bùng ở nắm đấm khi đấm (đòn 4 to hơn)
  spawnPunchFlame(finisher) {
    const dir = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    const p = this.position.clone().addScaledVector(dir, 2.8).setY(2.6);
    const ball = new THREE.Mesh(sphereGeo, glowMat(this.heat >= FLAME_SKILLS.PASSIVE.burnAt || this.isOverheated ? this.fxHot : this.fxFire, 0.75));
    ball.position.copy(p);
    this.scene.add(ball);
    const s = finisher ? 1.3 : 0.8;
    this.addEffect(0.18, (k) => {
      ball.scale.setScalar(s * (0.4 + k));
      ball.material.opacity = 0.75 * (1 - k);
    }, () => { this.scene.remove(ball); ball.material.dispose(); });
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    const P = FLAME_SKILLS.PASSIVE;
    if (!this.isDead) {
      if (this.overheatTimer > 0) {
        this.overheatTimer = Math.max(0, this.overheatTimer - dt);
        // Tự đốt máu mỗi 0.5s (không chết vì quá nhiệt: dừng ở 1 máu)
        this.selfBurnTick -= dt;
        if (this.selfBurnTick <= 0) {
          this.selfBurnTick += 0.5;
          if (!this.isPuppet) {
            const dmg = Math.min(this.health.max * P.overheatSelfBurn * 0.5, Math.max(0, this.health.current - 1));
            if (dmg > 0) this.health.damage(dmg);
          }
        }
        if (this.overheatTimer <= 0 && !this.isPuppet) this.endOverheat();
      } else if (this.coolTimer > 0) {
        this.coolTimer = Math.max(0, this.coolTimer - dt);
      } else if (!this.isPuppet) {
        // Không đánh trúng ai một lúc thì nguội dần
        this.heatIdle += dt;
        if (this.heatIdle > P.decayDelay && this.heat > 0) this.heat = Math.max(0, this.heat - P.decayPerSecond * dt);
      }
      this.updateDash(dt, vfx, targets, camera);
    }
    this.updateBurns(dt);
    this.updateDragons(dt, vfx, targets, camera);

    // Nắm đấm sáng theo nhiệt; quá nhiệt: quầng lửa + tàn lửa bốc lên
    const heatK = this.isOverheated ? 1 : this.heat / P.maxHeat;
    for (const g of this.fistGlows || []) {
      g.children.forEach((f, i) => {
        const flick = 1 + 0.25 * Math.sin(this.animTime * 18 + i * 1.9);
        f.material.opacity = 0.08 + 0.62 * heatK;
        f.scale.set(0.6 + 0.4 * heatK, (0.35 + 0.85 * heatK) * flick, 0.6 + 0.4 * heatK);
      });
    }
    if (this.aura) {
      const on = this.isOverheated;
      this.aura.visible = on;
      if (on) this.aura.material.opacity = 0.18 + 0.08 * Math.sin(this.animTime * 14);
    }
    if (this.isOverheated) {
      this.emberCd -= dt;
      if (this.emberCd <= 0) {
        this.emberCd = 0.06;
        this.spawnEmber(this.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 3, (Math.random() - 0.5) * 2)), Math.random() < 0.5 ? this.fxFire : this.fxEmber, 1);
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
  netExt() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return { h: Math.round(this.heat), o: r2(this.overheatTimer), cl: r2(this.coolTimer) };
  }

  applyNetExt(ext) {
    this.heat = ext.h ?? 0;
    this.overheatTimer = ext.o ?? 0;
    this.coolTimer = ext.cl ?? 0;
  }
}
