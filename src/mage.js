import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { MAGE_SKILLS, MAGE_STATS, CHAMPION, TOWER } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace } from './modelParts.js';
import { lineHazard, circleHazard } from './hazards.js';

// ========================================================
// TƯỚNG 2: PHÁP SƯ XÓA TRẮNG
//  Z - Thoái Cầu : giật lùi về sau, tung cầu bay ngắn ra trước -> trúng thì sát thương + choáng
//  X - Cầu Hư Vô : bắn cầu bay tới điểm chọn rồi nổ diện rộng
//  C - Xóa Trắng : 2 cầu bay chéo hai bên, hội tụ tại điểm chọn -> nổ trắng xoá
// ========================================================

const MAGE_PALETTES = {
  blue: { torso: 0xe9e6f2, legs: 0x3b3550, accent: 0x6fb4ff, accentEmissive: 0x1a3a77, skin: 0xf5cd30 },
  red: { torso: 0xf0e4e8, legs: 0x4a2a35, accent: 0xff5577, accentEmissive: 0x661122, skin: 0xf5cd30 }
};

const orbGeo = new THREE.SphereGeometry(1, 20, 16);

// withLight: chỉ dùng cho vật thể tồn tại lâu (cầu trên tay).
// Đạn bay KHÔNG gắn đèn: thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình.
function makeOrb(coreColor, glowColor, size, withLight = false) {
  const core = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: coreColor }));
  core.scale.setScalar(size);
  const glow = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({
    color: glowColor, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  glow.scale.setScalar(2.0);
  core.add(glow);
  if (withLight) core.add(new THREE.PointLight(glowColor, 3, 10, 2));
  return core;
}

function disposeOrb(orb) {
  orb.material.dispose();
  orb.children.forEach(c => c.material?.dispose());
}

export class EraserMage extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Hư Thanh',
      ...opts,
      kit: MAGE_SKILLS,
      stats: MAGE_STATS,
      championId: 'mage',
      palette: MAGE_PALETTES[team] || MAGE_PALETTES.blue
    });

    // Z: giật lùi về sau
    this.recoil = { active: false, timer: 0, start: new THREE.Vector3(), end: new THREE.Vector3() };
    this.orbs = [];     // đạn phép đang bay
    this.effects = [];  // hiệu ứng nổ đang chạy
    this.onWhiteout = null; // callback (pos) khi chiêu cuối phát nổ - main dùng để chớp trắng màn hình
  }

  // ---------- MÔ HÌNH: áo choàng trắng, mũ phù thuỷ, cầu trên tay ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;

    const hatMat = new THREE.MeshStandardMaterial({ color: 0x241c38, roughness: 0.6 });
    const bandMat = new THREE.MeshStandardMaterial({ color: P.accent, emissive: P.accentEmissive, roughness: 0.3 });
    this.materials.push(hatMat, bandMat);

    const brim = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.12, 4), hatMat);
    brim.rotation.y = Math.PI / 4;
    brim.position.y = 0.68;
    this.head.add(brim);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.5, 4), hatMat);
    hat.rotation.y = Math.PI / 4;
    hat.position.y = 1.45;
    hat.castShadow = true;
    this.head.add(hat);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.78, 0.18, 4), bandMat);
    band.rotation.y = Math.PI / 4;
    band.position.y = 0.82;
    this.head.add(band);

    // Mặt + tóc bạc dài dưới mũ
    const hairMat = stdMat(this, 0xdfe6f2, { roughness: 0.7 });
    addFace(this, this.head, { eye: 0x23306a, brow: 0x9aa4b8 });
    box(this.head, hairMat, 1.36, 1.05, 0.3, 0, 0.1, -0.56);
    box(this.head, hairMat, 1.2, 0.9, 0.26, 0, -0.75, -0.58); // tóc dài xoã sau gáy
    for (const s of [-1, 1]) box(this.head, hairMat, 0.18, 1.0, 0.55, s * 0.62, 0.02, 0.18);
    box(this.head, hairMat, 1.36, 0.2, 0.16, 0, 0.5, 0.62); // mái

    // Áo choàng dài tới chân + viền, cổ áo cao, khăn thắt lưng, tay áo rộng
    const robeMat = stdMat(this, P.torso, { roughness: 0.75 });
    const robe = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.55, 2.1, 8), robeMat);
    robe.position.y = -1.95;
    robe.castShadow = true;
    this.torso.add(robe);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.58, 0.16, 8), bandMat);
    hem.position.y = -2.93;
    this.torso.add(hem);
    box(this.torso, bandMat, 1.5, 0.32, 1.12, 0, 0.92, 0);          // cổ áo
    box(this.torso, bandMat, 2.06, 0.26, 1.06, 0, -0.75, 0);        // khăn thắt lưng
    box(this.torso, bandMat, 0.3, 0.9, 0.08, 0.45, -1.2, 0.56);      // đuôi khăn rủ trước
    box(this.torso, bandMat, 0.14, 1.7, 0.06, 0, 0.0, 0.52);         // viền vạt áo giữa ngực
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, robeMat, 1.3, 0.7, 1.3, 0, -0.35, 0);                 // tay áo rộng
      box(arm, bandMat, 1.32, 0.12, 1.32, 0, -0.68, 0);
    }

    // Quả cầu trên tay phải
    this.handOrb = makeOrb(0xffffff, P.accent, 0.42, true);
    this.handOrb.position.set(0, -1.3, 0.1);
    this.rightArm.add(this.handOrb);
    this.handOrbBase = 0.42;
  }

  // Bị khống chế thì cắt ngang cú giật lùi
  cancelActions() {
    super.cancelActions();
    if (this.recoil) this.recoil.active = false;
  }

  // ---------- TIỆN ÍCH ----------
  forwardTo(aim) {
    const dir = new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z);
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  // Giới hạn điểm ngắm trong tầm và trong bản đồ
  clampAim(aim, range) {
    const off = new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z);
    if (off.length() > range) off.setLength(range);
    const p = new THREE.Vector3(this.position.x + off.x, 0, this.position.z + off.z);
    this.world?.clampToBounds(p, 0.5);
    return p;
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castRecoilOrb(aimPoint, vfx, camera);
    if (key === 'X') return this.castVoidOrb(aimPoint, vfx, camera);
    if (key === 'C') return this.castWhiteout(aimPoint, vfx, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu
  castSkillZ(aim, vfx, targets, camera) { return this.castRecoilOrb(aim, vfx, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castVoidOrb(aim, vfx, camera); }
  castSkillC(vfx, targets, camera, aim = null) {
    const p = aim || this.position.clone().add(new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle)).multiplyScalar(10));
    return this.castWhiteout(p, vfx, camera);
  }

  // ---------- M1: BẮN CẦU PHÉP TẦM XA ----------
  // Bay thẳng theo hướng đang nhìn (hướng chuột), trúng kẻ địch đầu tiên (kể cả trụ).
  // Hỗ trợ ngắm: có địch trong tầm lệch ít so với hướng ngắm thì bắn thẳng vào nó.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.recoil.active || this.isLeaping || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = this.kit.M1;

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

    const isFinisher = this.comboIndex === 3;
    const start = this.position.clone().addScaledVector(dir, 1.2);
    start.y = 2.6;
    const mesh = makeOrb(0xffffff, isFinisher ? 0xe6cfff : this.palette.accent, isFinisher ? 0.45 : 0.28);
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.orbs.push({
      type: 'bolt', mesh, dir: dir.clone(), traveled: 0,
      damage: isFinisher ? cfg.finisherDamage : cfg.damage,
      kind: isFinisher ? 'crit' : 'basic', finisher: isFinisher
    });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = cfg.interval;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateBolt(o, i, dt, vfx, targets) {
    const cfg = this.kit.M1;
    const step = cfg.speed * dt;
    o.mesh.position.addScaledVector(o.dir, step);
    o.traveled += step;

    for (const t of this.getAttackTargets(targets)) {
      if (t.isStructure && o.traveled > TOWER.siegeReach) continue; // không bắn trụ từ ngoài tầm trụ
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(o.mesh.position, t.position) > cfg.hitRadius + r) continue;
      t.takeDamage(o.damage, o.kind, this);
      if (!t.isDead && !t.isStructure && o.finisher) t.knockback?.(o.dir, 8, 0);
      soundFX.playHitImpact(o.finisher);
      if (vfx) vfx.spawnHitSparks(o.mesh.position.clone());
      this.removeOrb(i);
      return;
    }
    if (o.traveled >= cfg.range) this.removeOrb(i);
  }

  // ---------- Z: LAO CẦU ----------
  // ---------- Z: THOÁI CẦU ----------
  // Giật lùi về phía ngược hướng ngắm (mặt vẫn hướng về trước), đồng thời tung cầu bay ngắn ra trước.
  castRecoilOrb(aim, vfx, camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = this.kit.Z;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));

    // Tung cầu từ vị trí hiện tại (trước khi lùi)
    const start = this.position.clone().addScaledVector(dir, 1.0);
    start.y = 2.4;
    const mesh = makeOrb(0xffffff, this.palette.accent, 0.6);
    mesh.position.copy(start);
    this.scene.add(mesh);
    this.orbs.push({ type: 'shot', mesh, dir: dir.clone(), traveled: 0 });

    // Giật lùi
    const r = this.recoil;
    r.active = true;
    r.timer = 0;
    r.start.copy(this.position).setY(0);
    // Bị giam trong Thánh Vực: không giật lùi được (cầu vẫn bay)
    const back = this.isMobilityLocked ? 0 : cfg.backDistance;
    r.end.copy(this.position).addScaledVector(dir, -back).setY(0);
    this.world?.clampToBounds(r.end, this.hitRadius);
    this.castPoseTimer = cfg.backDuration + 0.08; // giữ tư thế đẩy tay ra trước khi lùi
    this.isGrounded = true;
    this.jumpVelocity = 0;

    soundFX.playDash();
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.12);
    return true;
  }

  updateRecoil(dt, vfx) {
    const cfg = this.kit.Z;
    const r = this.recoil;
    r.timer += dt;
    const t = Math.min(1, r.timer / cfg.backDuration);
    const ease = 1 - (1 - t) * (1 - t); // giật mạnh lúc đầu, chậm dần
    this.position.lerpVectors(r.start, r.end, ease);
    this.position.y = 0;
    if (vfx && Math.random() < 0.6) vfx.spawnDashGhost(this.root);
    if (t >= 1) r.active = false;
  }

  // Cầu Z bay thẳng, trúng kẻ địch đầu tiên: sát thương + choáng + đẩy lùi
  updateShot(o, i, dt, vfx, targets) {
    const cfg = this.kit.Z;
    const step = cfg.orbSpeed * dt;
    o.mesh.position.addScaledVector(o.dir, step);
    o.traveled += step;
    o.mesh.rotation.y += dt * 10;

    for (const target of this.getSkillTargets(targets)) {
      const r = target.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(o.mesh.position, target.position) > cfg.orbHitRadius + r) continue;
      target.takeDamage(cfg.damage, 'skill', this);
      if (!target.isDead) {
        target.knockback?.(o.dir, cfg.knockback, 0);
        target.applyStun?.(cfg.stun, vfx);
      }
      soundFX.playHitImpact(true);
      if (vfx) vfx.spawnHitSparks(o.mesh.position.clone());
      this.spawnFlash(o.mesh.position.clone(), 1.6, false);
      this.removeOrb(i);
      return;
    }
    if (o.traveled >= cfg.orbRange) {
      this.spawnFlash(o.mesh.position.clone(), 1.0, false);
      this.removeOrb(i);
    }
  }

  // ---------- X: CẦU HƯ VÔ - 5 CẦU ĐUỔI ----------
  // Chỉ dùng được khi có tướng địch (nhìn thấy) trong tầm đánh thường. 5 cầu toả hình quạt rồi
  // bẻ lái đuổi theo tướng đó; trúng kẻ địch đầu tiên chạm phải (lính đứng chắn sẽ đỡ).
  // Mục tiêu chết / núp vào cỏ, hoặc bay quá lâu thì cầu tan.
  findSeekerTarget(aim) {
    const cfg = this.kit.X;
    let best = null;
    let bestD = Infinity;
    for (const u of this.world?.units ?? []) {
      if (!u.isChampion || u.isDead || u.team === this.team) continue;
      // Máy khách diễn lại: chủ phòng đã xác nhận có mục tiêu -> bỏ qua tầm / tầm nhìn (vị trí có thể lệch chút)
      if (!this.replaying) {
        if (horizontalDistance(this.position, u.position) - (u.hitRadius ?? CHAMPION.hitRadius) > cfg.range) continue;
        if (!this.world.canSee(this.team, u)) continue;
      }
      const d = horizontalDistance(aim ?? this.position, u.position);
      if (d < bestD) { bestD = d; best = u; }
    }
    return best;
  }

  castVoidOrb(aim, vfx, camera) {
    if (!this.canCast('X')) return false;
    const target = this.findSeekerTarget(aim);
    if (!target || !this.beginCast('X')) return false;
    const cfg = this.kit.X;
    this.faceTowards(target.position);
    this.castPoseTimer = 0.25;

    const base = Math.atan2(target.position.x - this.position.x, target.position.z - this.position.z);
    const start = this.handWorldPos();
    for (let i = 0; i < cfg.count; i++) {
      // Toả quạt đều từ -fanAngle tới +fanAngle quanh hướng mục tiêu
      const a = base + (cfg.count > 1 ? (i / (cfg.count - 1) - 0.5) * 2 * cfg.fanAngle : 0);
      const mesh = makeOrb(0xffffff, 0xb9a6ff, 0.32);
      mesh.position.copy(start);
      this.scene.add(mesh);
      this.orbs.push({ type: 'seeker', mesh, dir: new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), target, age: 0 });
    }

    soundFX.playPullWhoosh();
    camera?.addShake?.(0.08);
    return true;
  }

  updateSeeker(o, i, dt, vfx, targets) {
    const cfg = this.kit.X;
    const t = o.target;
    o.age += dt;
    if (!t || t.isDead || o.age >= cfg.lifetime || (this.world && !this.world.canSee(this.team, t))) {
      this.spawnFlash(o.mesh.position.clone(), 0.6, false);
      this.removeOrb(i);
      return;
    }
    // Bẻ lái về phía mục tiêu, càng bay lâu bẻ càng gắt (không bao giờ quay vòng mãi quanh mục tiêu)
    const cur = Math.atan2(o.dir.x, o.dir.z);
    const want = Math.atan2(t.position.x - o.mesh.position.x, t.position.z - o.mesh.position.z);
    let delta = want - cur;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    const maxTurn = cfg.turnRate * (1 + o.age * 3) * dt;
    const a = cur + THREE.MathUtils.clamp(delta, -maxTurn, maxTurn);
    o.dir.set(Math.sin(a), 0, Math.cos(a));
    o.mesh.position.addScaledVector(o.dir, cfg.speed * dt);
    o.mesh.position.y += (1.8 - o.mesh.position.y) * Math.min(1, dt * 6);
    o.mesh.rotation.y += dt * 10;

    // Trúng kẻ địch đầu tiên chạm phải (tướng hoặc lính đứng chắn)
    for (const u of this.getSkillTargets(targets ?? this.world)) {
      const r = u.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(o.mesh.position, u.position) > cfg.hitRadius + r) continue;
      u.takeDamage(cfg.damage, 'skill', this);
      soundFX.playHitImpact(false);
      if (vfx) vfx.spawnHitSparks(o.mesh.position.clone());
      this.removeOrb(i);
      return;
    }
  }

  // ---------- C: XÓA TRẮNG ----------
  castWhiteout(aim, vfx, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = this.kit.C;
    const target = this.clampAim(aim, cfg.range);
    const dir = this.forwardTo(target);
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    this.faceTowards(target);
    this.castPoseTimer = 0.45;

    const end = target.clone().setY(1.6);
    const group = { exploded: false, end: end.clone(), pending: 2 };
    for (const sign of [-1, 1]) {
      const start = this.position.clone().addScaledVector(side, sign * cfg.spread).addScaledVector(dir, 1.0);
      start.y = 2.2;
      // Điểm điều khiển cong ra ngoài để 2 quả bay chéo vào nhau
      const ctrl = start.clone().lerp(end, 0.5).addScaledVector(side, sign * cfg.spread * 0.6);
      ctrl.y = 3.2;
      const mesh = makeOrb(0xffffff, sign < 0 ? 0xbfe6ff : 0xe6cfff, 0.65);
      mesh.position.copy(start);
      this.scene.add(mesh);
      this.orbs.push({
        type: 'whiteout', mesh, start, ctrl, end, timer: 0, duration: cfg.travelTime,
        hit: new Set(), group
      });
    }

    soundFX.playLeapLaunch();
    camera?.addShake?.(0.2);
    return true;
  }

  handWorldPos() {
    const p = new THREE.Vector3();
    this.handOrb.getWorldPosition(p);
    return p;
  }

  // ---------- NỔ ----------
  explode(pos, radius, damage, kind, vfx, targets, { knockup = 0, stun = 0, push = 0 } = {}) {
    for (const target of this.getSkillTargets(targets)) {
      const r = target.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(pos, target.position) > radius + r) continue;
      target.takeDamage(damage, kind, this);
      if (target.isDead) continue;
      if (knockup > 0) target.knockup?.(knockup, stun, vfx);
      else if (push > 0) {
        const d = new THREE.Vector3(target.position.x - pos.x, 0, target.position.z - pos.z);
        if (d.lengthSq() < 0.01) d.set(0, 0, 1);
        target.knockback?.(d.normalize(), push, 2);
      }
    }
    if (vfx) vfx.spawnSlamImpact(new THREE.Vector3(pos.x, 0, pos.z), radius);
    this.spawnFlash(pos, radius, kind === 'ult');
  }

  // Cầu sáng trắng nở to rồi tan
  spawnFlash(pos, radius, big) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
    const mesh = new THREE.Mesh(orbGeo, mat);
    mesh.position.copy(pos);
    mesh.scale.setScalar(0.5);
    this.scene.add(mesh);
    // Vòng sáng loang trên mặt đất (thay cho đèn để không khựng hình)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.CircleGeometry(1, 40), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.06, pos.z);
    this.scene.add(ring);
    this.effects.push({ mesh, ring, timer: 0, duration: big ? 0.6 : 0.35, radius: radius * (big ? 1.25 : 1.0) });
  }

  // Chiêu né được: cầu Z bay thẳng, điểm hội tụ Xóa Trắng (5 cầu đuổi của X thì không né được)
  dodgeHazards() {
    const list = [];
    const seen = new Set();
    for (const o of this.orbs) {
      if (o.type === 'shot') {
        const cfg = this.kit.Z;
        list.push(lineHazard(o, o.mesh.position, o.dir, cfg.orbRange - o.traveled, cfg.orbHitRadius, cfg.orbSpeed));
      } else if (o.type === 'whiteout' && !seen.has(o.group)) {
        seen.add(o.group);
        list.push(circleHazard(o.group, o.group.end, this.kit.C.radius, o.duration - o.timer));
      }
    }
    return list;
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    // Cầu trên tay phát sáng nhấp nháy, to hơn khi lao
    const pulse = 1 + Math.sin(this.animTime * 6) * 0.08;
    this.handOrb.scale.setScalar(this.handOrbBase * pulse);

    if (this.recoil.active) {
      if (this.isDead) this.recoil.active = false;
      else this.updateRecoil(dt, vfx);
    }

    // Đạn phép
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      if (o.type === 'bolt') {
        this.updateBolt(o, i, dt, vfx, targets);
      } else if (o.type === 'shot') {
        this.updateShot(o, i, dt, vfx, targets);
      } else if (o.type === 'seeker') {
        this.updateSeeker(o, i, dt, vfx, targets);
      } else if (o.type === 'whiteout') {
        const cfg = this.kit.C;
        o.timer += dt;
        const t = Math.min(1, o.timer / o.duration);
        // Đường cong bậc 2: start -> ctrl -> end
        const a = o.start.clone().lerp(o.ctrl, t);
        const b = o.ctrl.clone().lerp(o.end, t);
        o.mesh.position.copy(a.lerp(b, t));
        o.mesh.rotation.y += dt * 8;

        // Quét sát thương trên đường bay
        for (const target of this.getSkillTargets(targets)) {
          if (o.hit.has(target)) continue;
          const r = target.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(o.mesh.position, target.position) > cfg.pathRadius + r) continue;
          o.hit.add(target);
          target.takeDamage(cfg.pathDamage, 'skill', this);
        }

        if (t >= 1) {
          o.group.pending--;
          if (o.group.pending <= 0 && !o.group.exploded) {
            o.group.exploded = true;
            this.explode(o.group.end, cfg.radius, cfg.damage, 'ult', vfx, targets, { knockup: cfg.knockupVelocity, stun: cfg.stun });
            soundFX.playGroundSlamImpact();
            soundFX.playEarthStomp();
            camera?.addShake?.(0.6);
            if (this.onWhiteout) this.onWhiteout(o.group.end.clone());
          }
          this.removeOrb(i);
        }
      }
    }

    // Hiệu ứng chớp nổ
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.timer += dt;
      const t = Math.min(1, e.timer / e.duration);
      e.mesh.scale.setScalar(0.5 + (e.radius - 0.5) * Math.sqrt(t));
      e.mesh.material.opacity = 0.95 * (1 - t);
      e.ring.scale.setScalar(e.radius * 1.4 * Math.sqrt(t) + 0.5);
      e.ring.material.opacity = 0.8 * (1 - t);
      if (t >= 1) {
        this.scene.remove(e.mesh);
        this.scene.remove(e.ring);
        e.mesh.material.dispose();
        e.ring.material.dispose();
        e.ring.geometry.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  removeOrb(i) {
    const o = this.orbs[i];
    this.scene.remove(o.mesh);
    disposeOrb(o.mesh);
    this.orbs.splice(i, 1);
  }
}
