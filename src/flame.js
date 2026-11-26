import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { FLAME_SKILLS, FLAME_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace, addBoots } from './modelParts.js';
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
  blue: { torso: 0x2d3e66, legs: 0x1c2438, accent: 0xff8a2e, accentEmissive: 0x6e2a00, skin: 0xf5cd30, band: 0x3fa9ff },
  red: { torso: 0x6a1f1f, legs: 0x2a1212, accent: 0xff8a2e, accentEmissive: 0x6e2a00, skin: 0xf5cd30, band: 0xff3b3b }
};

const FIRE = 0xff7a1a;
const FIRE_HOT = 0xffd24a;
const EMBER = 0xff3a10;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 40);
const circleGeo = new THREE.CircleGeometry(1, 36);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const SHARED = new Set([boxGeo, ringGeo, circleGeo, sphereGeo]);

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
      name: 'Hỏa Quyền',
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

  // ---------- MÔ HÌNH: tóc dựng đỏ cam, băng đô, áo võ hở ngực, nắm đấm quấn băng bốc lửa ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;
    const hairMat = stdMat(this, 0xd2451e, { roughness: 0.6 });
    const bandMat = stdMat(this, P.band, { roughness: 0.6 });
    const wrapMat = stdMat(this, 0xf2e6d0, { roughness: 0.9 });
    const beltMat = stdMat(this, 0x1a1410, { roughness: 0.7 });
    const giMat = stdMat(this, P.torso, { roughness: 0.8 });

    addFace(this, this.head, { eye: 0x2a1408, brow: 0x7a1e08, mood: 'fierce' });
    // Tóc dựng nhọn như ngọn lửa
    box(this.head, hairMat, 1.36, 0.25, 1.36, 0, 0.7, 0);
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.75, 4), hairMat);
      spike.position.set(-0.5 + i * 0.25, 1.05, -0.1 + (i % 2) * 0.15);
      spike.rotation.z = (i - 2) * -0.25;
      this.head.add(spike);
    }
    box(this.head, hairMat, 1.36, 0.8, 0.25, 0, 0.3, -0.58);
    // Băng đô + 2 đuôi băng bay sau gáy
    box(this.head, bandMat, 1.4, 0.18, 1.4, 0, 0.45, 0);
    for (const s of [-1, 1]) {
      const tail = box(this.head, bandMat, 0.14, 0.6, 0.06, s * 0.18, 0.2, -0.75);
      tail.rotation.x = 0.5;
      tail.rotation.z = s * 0.25;
    }

    // Áo võ hở cổ chữ V, đai đen
    for (const s of [-1, 1]) {
      const lapel = box(this.torso, giMat, 0.55, 1.6, 0.08, s * 0.45, 0.15, 0.53);
      lapel.rotation.z = s * 0.18;
    }
    box(this.torso, beltMat, 2.06, 0.3, 1.06, 0, -0.75, 0);
    box(this.torso, beltMat, 0.25, 0.7, 0.06, 0.35, -1.1, 0.54);
    addBoots(this, beltMat);

    // Nắm đấm quấn băng + lớp lửa phát sáng (sáng theo nhiệt)
    this.fistGlows = [];
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, wrapMat, 1.08, 0.6, 1.08, 0, -1.25, 0);
      const glow = new THREE.Mesh(sphereGeo, solidMat(0xff6a10, 0.2));
      glow.scale.setScalar(0.75);
      glow.position.y = -1.35;
      arm.add(glow);
      this.fistGlows.push(glow);
    }

    // Quầng lửa bao quanh người khi quá nhiệt
    this.aura = new THREE.Mesh(sphereGeo, glowMat(EMBER, 0));
    this.aura.position.y = 3.0;
    this.aura.scale.set(2.4, 3.2, 2.4);
    this.aura.visible = false;
    this.group.add(this.aura);
  }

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
    this.spawnBlast(this.position.clone(), 3.2, FIRE_HOT, 0.4);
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
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 5), glowMat(i % 2 ? FIRE : FIRE_HOT, 0.85));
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
    if (d.trailCd <= 0) { d.trailCd = 0.03; this.spawnEmber(this.position.clone().setY(2.5), FIRE, 0.9); }
    // Trúng mọi kẻ địch trên đường lao (mỗi kẻ 1 lần)
    for (const t of this.getSkillTargets(targets)) {
      if (d.hit.has(t) || t.isStructure) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(this.position, t.position) > cfg.hitRadius + r) continue;
      d.hit.add(t);
      this.strike(t, cfg.damage, 'skill');
      if (!t.isDead) t.knockback?.(d.dir, cfg.knockback, 0);
      this.onHit(t, cfg.heat, false);
      this.spawnBlast(t.position.clone(), 1.8, FIRE_HOT, 0.25);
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
    this.spawnBlast(this.position.clone(), cfg.radius, big > 0.6 ? FIRE_HOT : FIRE, 0.45);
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
    const hot = solidMat(0xffb020, 1);    // màu đặc: cộng sáng trên nền tối bị cháy thành trắng
    const fire = solidMat(0xff5a10, 1);
    const dark = solidMat(0x7a1000, 1);
    const eyeMat = solidMat(0xfff27a, 1);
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
    const halo = glowMat(FIRE, 0.25);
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
    this.spawnBlast(origin.clone().addScaledVector(dir, 1.5), 2.2, FIRE_HOT, 0.3);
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
      if (Math.random() < 0.6) this.spawnEmber(hp.clone().setY(2.8), Math.random() < 0.5 ? FIRE : FIRE_HOT, 1.2);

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
        this.spawnBlast(t.position.clone(), 2.0, FIRE_HOT, 0.3);
        if (vfx) vfx.spawnHitSparks(t.position.clone().setY(2.6));
        soundFX.playHitImpact(true);
        camera?.addShake?.(0.2);
      }
      if (dr.traveled >= cfg.length) {
        this.spawnBlast(hp.clone(), 2.6, FIRE, 0.35);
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
    const ring = new THREE.Mesh(ringGeo, glowMat(FIRE_HOT, 0.9));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.1, pos.z);
    const dome = new THREE.Mesh(sphereGeo, glowMat(color, 0.35));
    dome.position.set(pos.x, 0.5, pos.z);
    this.scene.add(floor, ring, dome);
    for (let i = 0; i < 8; i++) this.spawnEmber(new THREE.Vector3(pos.x + (Math.random() - 0.5) * radius, 0.8, pos.z + (Math.random() - 0.5) * radius), i % 2 ? FIRE : FIRE_HOT, 1.4);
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
    const ball = new THREE.Mesh(sphereGeo, glowMat(this.heat >= FLAME_SKILLS.PASSIVE.burnAt || this.isOverheated ? FIRE_HOT : FIRE, 0.75));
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
      g.material.opacity = 0.12 + 0.4 * heatK + (this.isOverheated ? 0.1 * Math.sin(this.animTime * 20) : 0);
      g.scale.setScalar(0.65 + 0.35 * heatK);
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
        this.spawnEmber(this.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 3, (Math.random() - 0.5) * 2)), Math.random() < 0.5 ? FIRE : EMBER, 1);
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
