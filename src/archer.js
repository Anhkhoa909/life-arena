import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { ARCHER_SKILLS, ARCHER_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { shapeHazard } from './hazards.js';

// ========================================================
// TƯỚNG 5: PHONG LINH TIỄN NỮ (xạ thủ, ý tưởng của người dùng)
//  Nội tại - Tên Cắm         : mỗi phát bắn trúng tướng cắm lại 1 mũi tên trên người (tối đa 6)
//  Z - Phong Tiễn Trận       : vùng gió tại chỗ; đứng trong vùng bắn nhanh hơn & đau hơn
//  X - Câu Hồn Tiễn          : giật tên đang cắm -> kéo đối thủ về phía mình, làm chậm
//  C - Lùi Bước Tiễn Vũ      : tốc biến lùi về sau, mưa tên phủ vùng phía trước
// Đạn / hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

const ARCHER_PALETTES = {
  blue: { torso: 0x2f8f5b, legs: 0x1d3b2a, accent: 0x9dffb0, accentEmissive: 0x0d4420, skin: 0xf5cd30 },
  red: { torso: 0x9a2f52, legs: 0x3b1d2a, accent: 0xffb0c8, accentEmissive: 0x44101f, skin: 0xf5cd30 }
};

const WIND = 0x9dffd0;
const HAIR = 0x4a2a14;

// Hình học dùng chung (không dispose theo từng mũi tên)
const shaftGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6);
shaftGeo.rotateX(Math.PI / 2);                      // dọc trục Z, mũi ở +Z
const tipGeo = new THREE.ConeGeometry(0.16, 0.5, 6);
tipGeo.rotateX(Math.PI / 2);
tipGeo.translate(0, 0, 1.3);
const fletchGeo = new THREE.BoxGeometry(0.04, 0.32, 0.5);
fletchGeo.translate(0, 0, -0.95);
const circleGeo = new THREE.CircleGeometry(1, 64);
const ringGeo = new THREE.RingGeometry(0.94, 1, 64);
const arcGeo = new THREE.RingGeometry(0.55, 0.62, 32, 1, 0, Math.PI * 0.6); // vệt gió cong
// Lá (hình thoi dẹt) & đốm gió
const leafShape = new THREE.Shape();
leafShape.moveTo(0, -0.5); leafShape.quadraticCurveTo(0.32, 0, 0, 0.5); leafShape.quadraticCurveTo(-0.32, 0, 0, -0.5);
const leafGeo = new THREE.ShapeGeometry(leafShape);
const moteGeo = new THREE.SphereGeometry(1, 8, 6);
const LEAF_COLORS = [0x5fd06a, 0x8ee86a, 0x3fae6a, 0xc8f27a];
const SHARED_GEOS = new Set([shaftGeo, tipGeo, fletchGeo, circleGeo, ringGeo, arcGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !SHARED_GEOS.has(o.geometry) && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material && !o.material.userData.shared) o.material.dispose();
  });
}

export class WindArcher extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Venya',
      ...opts,
      kit: ARCHER_SKILLS,
      stats: ARCHER_STATS,
      championId: 'archer',
      palette: ARCHER_PALETTES[team] || ARCHER_PALETTES.blue
    });

    this.autoFire = true;      // máy tính: giữ chuột trái = bắn liên tục
    this.arrows = [];          // tên đang bay (đánh thường)
    this.marks = new Map();    // Tên Cắm: mục tiêu -> { count, timer, meshes[] }
    this.zone = null;          // Phong Tiễn Trận đang tồn tại
    this.rains = [];           // mưa tên đang rơi
    this.effects = [];         // hiệu ứng tạm thời: { timer, duration, tick(k), dispose() }
  }

  // ---------- MÔ HÌNH: tóc đuôi ngựa, váy, ống tên, cung ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;

    const hairMat = new THREE.MeshStandardMaterial({ color: HAIR, roughness: 0.7 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: P.legs, roughness: 0.6 });
    const trimMat = new THREE.MeshStandardMaterial({ color: P.accent, emissive: P.accentEmissive, roughness: 0.3 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, roughness: 0.5 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a1a2a });
    const blushMat = new THREE.MeshBasicMaterial({ color: 0xff9a8a });
    this.materials.push(hairMat, skirtMat, trimMat, woodMat);

    // Tóc: phủ đỉnh đầu + mái + phần sau gáy
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.38, 1.38), hairMat);
    top.position.y = 0.72;
    this.head.add(top);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.25, 0.3), hairMat);
    back.position.set(0, 0.05, -0.6);
    this.head.add(back);
    const fringe = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.28, 0.16), hairMat);
    fringe.position.set(0, 0.45, 0.62);
    this.head.add(fringe);
    for (const x of [-0.62, 0.62]) {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 1.1), hairMat);
      side.position.set(x, 0.15, -0.1);
      this.head.add(side);
    }
    // Đuôi ngựa + dây buộc tóc
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.2), trimMat);
    tie.position.set(0, 0.55, -0.82);
    this.head.add(tie);
    this.ponytail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.5, 0.36), hairMat);
    this.ponytail.geometry.translate(0, -0.75, 0);
    this.ponytail.position.set(0, 0.55, -0.9);
    this.ponytail.rotation.x = -0.35;
    this.head.add(this.ponytail);

    // Mắt + má hồng
    for (const x of [-0.3, 0.3]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 0.04), eyeMat);
      eye.position.set(x, 0.05, 0.64);
      this.head.add(eye);
      const blush = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.03), blushMat);
      blush.position.set(x * 1.45, -0.2, 0.635);
      this.head.add(blush);
    }

    // Váy xoè dưới thân + viền
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 1.4, 0.95, 8), skirtMat);
    skirt.position.y = -1.2;
    skirt.castShadow = true;
    this.torso.add(skirt);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(1.41, 1.43, 0.12, 8), trimMat);
    hem.position.y = -1.64;
    this.torso.add(hem);

    // Ống tên sau lưng (chéo vai) + đuôi tên ló ra
    const quiver = new THREE.Group();
    quiver.position.set(0.35, 0.2, -0.72);
    quiver.rotation.z = -0.35;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.7, 10), woodMat);
    quiver.add(tube);
    const fletchMat = new THREE.MeshStandardMaterial({ color: P.accent, emissive: P.accentEmissive });
    this.materials.push(fletchMat);
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.22), fletchMat);
      f.position.set(-0.12 + i * 0.12, 1.05, 0);
      quiver.add(f);
    }
    this.torso.add(quiver);

    // Cung trên tay trái: bowPivot xoay bù để cung luôn dựng đứng, cong về phía trước
    this.bowPivot = new THREE.Group();
    this.bowPivot.position.set(0, -0.85, 0);
    this.leftArm.add(this.bowPivot);
    // Ép dẹt theo trục Z để cung cong vừa phải; tay nắm đúng giữa lưng cung, dây ở phía sau
    const R = 1.45;
    const bowShape = new THREE.Group();
    bowShape.scale.z = 0.45;
    this.bowPivot.add(bowShape);
    const limbOuter = new THREE.Group();
    limbOuter.rotation.y = Math.PI / 2;
    const limb = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 6, 24, Math.PI), woodMat);
    limb.rotation.z = Math.PI / 2; // 2 đầu cung dọc trục Y, lưng cung hướng +Z (phía trước)
    limbOuter.add(limb);
    limbOuter.position.z = -R;
    bowShape.add(limbOuter);
    const stringMat = new THREE.MeshBasicMaterial({ color: 0xf2f2f2 });
    this.materials.push(stringMat);
    const bowString = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, R * 2, 4), stringMat);
    bowString.position.z = -R;
    bowShape.add(bowString);

    // Vật liệu mũi tên dùng chung (không đưa vào this.materials để khỏi bị mờ theo bụi cỏ)
    this.arrowMats = {
      shaft: new THREE.MeshBasicMaterial({ color: 0xe8d6b0 }),
      tip: new THREE.MeshBasicMaterial({ color: 0xdfe8ff }),
      fletch: new THREE.MeshBasicMaterial({ color: P.accent })
    };
    for (const m of Object.values(this.arrowMats)) m.userData.shared = true;
  }

  // Cung luôn dựng đứng; khi bắn: tay trái đưa cung ra trước, tay phải kéo dây
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (!this.bowPivot) return;
    const shooting = this.isPunching && this.punchTimer > 0;
    if (shooting || this.castPoseTimer > 0) {
      const k = Math.min(1, 30 * dt);
      this.leftShoulder.rotation.x = THREE.MathUtils.lerp(this.leftShoulder.rotation.x, -1.6, k);
      this.leftShoulder.rotation.z = THREE.MathUtils.lerp(this.leftShoulder.rotation.z, 0, k);
      const draw = shooting ? 1 - this.punchTimer / 0.22 : 0.5;
      this.rightShoulder.rotation.x = THREE.MathUtils.lerp(this.rightShoulder.rotation.x, -1.45 + draw * 0.35, k);
      this.rightShoulder.rotation.z = THREE.MathUtils.lerp(this.rightShoulder.rotation.z, 0.55, k);
    }
    this.bowPivot.rotation.x = -(this.leftShoulder.rotation.x + this.torso.rotation.x);
    // Đuôi ngựa lắc theo nhịp chạy
    this.ponytail.rotation.x = -0.35 + (this.isMoving ? Math.sin(this.runCycle * 2) * 0.15 - 0.2 : 0);
  }

  // ---------- TRẠNG THÁI ----------
  get inZone() {
    const z = this.zone;
    return !!(z && !this.isDead && horizontalDistance(this.position, z.center) <= ARCHER_SKILLS.Z.radius);
  }

  get damageMultiplier() {
    return this.inZone ? 1 + ARCHER_SKILLS.Z.damageBonus : 1;
  }

  get attackSpeedMultiplier() {
    return this.inZone ? 1 + ARCHER_SKILLS.Z.attackSpeedBonus : 1;
  }

  get attackInterval() {
    return ARCHER_SKILLS.M1.interval / this.attackSpeedMultiplier;
  }

  dmg(base) {
    return Math.round(base * this.damageMultiplier);
  }

  // Số tên đang cắm trên một mục tiêu
  marksOn(target) {
    return this.marks.get(target)?.count ?? 0;
  }

  get totalMarks() {
    let n = 0;
    for (const m of this.marks.values()) n += m.count;
    return n;
  }

  // Kẻ địch có tên cắm, còn sống, trong tầm giật
  pullableTargets() {
    const list = [];
    for (const [t, m] of this.marks) {
      if (t.isDead || m.count <= 0) continue;
      if (horizontalDistance(t.position, this.position) > ARCHER_SKILLS.X.range + (t.hitRadius ?? 1)) continue;
      list.push(t);
    }
    return list;
  }

  // X không có tên nào để giật (trong tầm) thì không dùng được
  isSkillBlocked(key) {
    return key === 'X' && this.pullableTargets().length === 0;
  }

  canCast(key) {
    if (this.replaying) return true;
    if (this.isSkillBlocked(key)) return false;
    return super.canCast(key);
  }

  // Máy khách (chơi qua mạng): đặt số tên đang cắm trên mục tiêu theo chủ phòng
  setMarks(target, n) {
    if (!target) return;
    const cur = this.marksOn(target);
    if (n <= 0) { if (cur) this.clearMarks(target); return; }
    if (n > cur) this.addMarks(target, n - cur);
    else if (n < cur) { this.clearMarks(target); this.addMarks(target, n); }
    const m = this.marks.get(target);
    if (m) m.timer = ARCHER_SKILLS.PASSIVE.duration; // chủ phòng quyết định lúc rơi
  }

  die(killer = null) {
    super.die(killer);
    this.clearAllMarks();
  }

  respawn() {
    super.respawn();
    this.clearAllMarks();
    this.removeZone();
  }

  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  // ---------- MÀU HIỆU ỨNG (skin đổi được qua skin.fxColors) ----------
  get fxWind() { return this.skin?.fxColors?.wind ?? WIND; }
  get fxLeaves() { return this.skin?.fxColors?.leaves ?? LEAF_COLORS; }
  get fxArc() { return this.skin?.fxColors?.arc ?? 0xffffff; }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castZone(camera);
    if (key === 'X') return this.castPull(vfx, camera);
    if (key === 'C') return this.castRain(aimPoint, targets, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  // ---------- MŨI TÊN ----------
  makeArrow(scale = 1) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(shaftGeo, this.arrowMats.shaft));
    g.add(new THREE.Mesh(tipGeo, this.arrowMats.tip));
    g.add(new THREE.Mesh(fletchGeo, this.arrowMats.fletch));
    this.arrowExtra?.(g); // skin gắn thêm đồ lên mũi tên (VD lá cờ)
    g.scale.setScalar(scale);
    return g;
  }

  // ---------- ĐÁNH THƯỜNG: BẮN TÊN ----------
  // Bay thẳng theo hướng đang nhìn, trúng kẻ địch đầu tiên (kể cả trụ).
  // Hỗ trợ ngắm: có địch trong tầm lệch ít so với hướng ngắm thì bắn thẳng vào nó.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = ARCHER_SKILLS.M1;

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
    const mesh = this.makeArrow(isFinisher ? 1.35 : 1);
    const muzzle = 1.3; // tên xuất phát trước người -> quãng bay trừ đi để tầm tính từ tâm người
    mesh.position.copy(this.position).addScaledVector(dir, muzzle);
    mesh.position.y = 2.9;
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(mesh);
    this.arrows.push({
      mesh, dir: dir.clone(), traveled: 0, maxTravel: cfg.range - muzzle,
      damage: this.dmg(isFinisher ? cfg.finisherDamage : cfg.damage),
      kind: isFinisher ? 'crit' : 'basic'
    });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = this.attackInterval;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateArrow(a, i, dt, vfx, targets) {
    const cfg = ARCHER_SKILLS.M1;
    const step = Math.min(cfg.speed * dt, a.maxTravel - a.traveled);
    const from = a.mesh.position.clone();
    a.mesh.position.addScaledVector(a.dir, step);
    a.traveled += step;
    a.trailCd = (a.trailCd ?? 0) - dt;
    if (a.trailCd <= 0) { a.trailCd = 0.025; this.spawnWindMote(a.mesh.position.clone().addScaledVector(a.dir, -0.8), a.kind === 'crit' ? 0.26 : 0.16); }

    // Xét va chạm theo cả đoạn bay trong khung hình (FPS thấp tên bay xa mỗi khung -> không xuyên qua người)
    let hit = null;
    let hitAlong = Infinity;
    for (const t of this.getAttackTargets(targets)) {
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      const along = THREE.MathUtils.clamp((t.position.x - from.x) * a.dir.x + (t.position.z - from.z) * a.dir.z, 0, step);
      const px = from.x + a.dir.x * along - t.position.x;
      const pz = from.z + a.dir.z * along - t.position.z;
      if (Math.hypot(px, pz) > cfg.hitRadius + r || along >= hitAlong) continue;
      hit = t;
      hitAlong = along;
    }
    if (hit) {
      const t = hit;
      a.mesh.position.copy(from).addScaledVector(a.dir, hitAlong);
      t.takeDamage(a.damage, a.kind, this);
      if (!t.isDead) this.addMarks(t, 1);
      soundFX.playHitImpact(a.kind === 'crit');
      if (vfx) vfx.spawnHitSparks(a.mesh.position.clone());
      this.spawnLeaves(a.mesh.position.clone(), a.kind === 'crit' ? 6 : 3, 1.6, 0.6);
      this.removeArrow(i);
      return;
    }
    if (a.traveled >= a.maxTravel) this.removeArrow(i);
  }

  removeArrow(i) {
    this.scene.remove(this.arrows[i].mesh);
    this.arrows.splice(i, 1);
  }

  // ---------- NỘI TẠI: TÊN CẮM ----------
  // Chỉ cắm lên tướng (và hình nhân tập ở sảnh)
  addMarks(target, n) {
    if (!(target.isChampion || target.isDummy) || target.isDead || !target.group) return;
    const P = ARCHER_SKILLS.PASSIVE;
    let m = this.marks.get(target);
    if (!m) {
      m = { count: 0, timer: 0, meshes: [] };
      this.marks.set(target, m);
    }
    m.count = Math.min(P.maxArrows, m.count + n);
    m.timer = P.duration;
    // Mũi tên cắm trên người: rải quanh thân, đuôi chĩa ra ngoài
    while (m.meshes.length < m.count) {
      const k = m.meshes.length;
      const arrow = this.makeArrow(0.7);
      const ang = k * 2.4 + Math.random() * 0.5;      // rải đều quanh người
      const r = (target.hitRadius ?? 1.1) + 0.5;
      arrow.position.set(Math.sin(ang) * r, 2.3 + (k % 3) * 0.55, Math.cos(ang) * r);
      arrow.rotation.order = 'YXZ';
      arrow.rotation.y = ang + Math.PI;               // mũi chĩa vào thân
      arrow.rotation.x = -0.25 + Math.random() * 0.2; // hơi chúc xuống
      target.group.add(arrow);
      m.meshes.push(arrow);
    }
  }

  clearMarks(target) {
    const m = this.marks.get(target);
    if (!m) return;
    for (const a of m.meshes) a.parent?.remove(a);
    this.marks.delete(target);
  }

  clearAllMarks() {
    for (const t of [...this.marks.keys()]) this.clearMarks(t);
  }

  updateMarks(dt) {
    for (const [t, m] of this.marks) {
      m.timer -= dt;
      if (t.isDead || m.timer <= 0) this.clearMarks(t);
    }
  }

  // ---------- Z: PHONG TIỄN TRẬN ----------
  castZone(camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = ARCHER_SKILLS.Z;
    this.removeZone();

    const center = this.position.clone().setY(0);
    const group = new THREE.Group();
    group.position.set(center.x, 0.05, center.z);
    const floor = new THREE.Mesh(circleGeo, glowMat(this.fxWind, 0.14));
    floor.rotation.x = -Math.PI / 2;
    floor.scale.setScalar(cfg.radius);
    group.add(floor);
    const edge = new THREE.Mesh(ringGeo, glowMat(this.fxWind, 0.85));
    edge.rotation.x = -Math.PI / 2;
    edge.scale.setScalar(cfg.radius);
    group.add(edge);
    // Các vệt gió cong xoay vòng
    const swirl = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const arc = new THREE.Mesh(arcGeo, glowMat(this.fxArc, 0.55));
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = (i / 6) * Math.PI * 2;
      arc.scale.setScalar(cfg.radius * (0.45 + (i % 3) * 0.22));
      arc.position.y = 0.02 + i * 0.002;
      swirl.add(arc);
    }
    group.add(swirl);
    // Lá bay vòng quanh vùng gió ở nhiều độ cao
    const orbit = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const leaf = new THREE.Mesh(leafGeo, new THREE.MeshBasicMaterial({ color: this.fxLeaves[i % this.fxLeaves.length], transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      const a = (i / 14) * Math.PI * 2;
      const r = cfg.radius * (0.35 + (i % 4) * 0.18);
      leaf.position.set(Math.sin(a) * r, 0.6 + (i % 5) * 0.7, Math.cos(a) * r);
      leaf.rotation.set(Math.random() * 3, Math.random() * 3, 0);
      leaf.scale.setScalar(1.1);
      orbit.add(leaf);
    }
    group.add(orbit);
    // 2 lớp xoáy gió trên cao
    const upper = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const arc = new THREE.Mesh(arcGeo, glowMat(this.fxWind, 0.35));
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = (i / 4) * Math.PI * 2;
      arc.scale.setScalar(cfg.radius * (0.4 + (i % 2) * 0.25));
      arc.position.y = 1.5 + (i % 2) * 1.5;
      upper.add(arc);
    }
    group.add(upper);
    this.scene.add(group);

    this.zone = { center, timer: cfg.duration, group, floor, edge, swirl, orbit, upper };
    this.spawnLeaves(center.clone().setY(1), 10, cfg.radius * 0.6, 0.9);
    this.castPoseTimer = 0.15;
    this.spawnRingFlash(center.clone(), cfg.radius, 0.35);
    soundFX.playDash();
    camera?.addShake?.(0.1);
    return true;
  }

  updateZone(dt) {
    const z = this.zone;
    if (!z) return;
    z.timer -= dt;
    if (z.timer <= 0) { this.removeZone(); return; }
    z.swirl.rotation.y += dt * 2.5;
    z.orbit.rotation.y += dt * 1.8;
    z.orbit.children.forEach((l, i) => { l.rotation.x += dt * 3; l.position.y += Math.sin(this.animTime * 3 + i) * 0.01; });
    z.upper.rotation.y -= dt * 3.2;
    const blink = z.timer < 0.7 ? 0.5 + 0.5 * Math.sin(this.animTime * 30) : 1;
    z.floor.material.opacity = (0.1 + 0.05 * Math.sin(this.animTime * 5)) * blink;
    z.edge.material.opacity = 0.85 * blink;
  }

  removeZone() {
    const z = this.zone;
    if (!z) return;
    this.scene.remove(z.group);
    disposeTree(z.group);
    this.zone = null;
  }

  // ---------- X: CÂU HỒN TIỄN ----------
  castPull(vfx, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = ARCHER_SKILLS.X;
    this.castPoseTimer = 0.2;

    for (const t of this.pullableTargets()) {
      const n = this.marksOn(t);
      const from = t.position.clone();
      t.takeDamage(this.dmg(cfg.damagePerArrow * n), 'skill', this);
      this.spawnReturningArrows(from, n);
      this.spawnSoulChain(this.position, from, 0.35);
      this.spawnLeaves(from.clone().setY(2.5), 4 + n, 1.8, 0.6);
      this.clearMarks(t);
      if (t.isDead) continue;

      // Kéo về phía Tiễn Nữ: mỗi mũi pullPerArrow mét, không gần hơn minDistance.
      // Đang bị Hộ Vệ cõng thì không giật xuống được.
      if (!t.carriedBy && t.pullTowards) {
        const toMe = new THREE.Vector3(this.position.x - t.position.x, 0, this.position.z - t.position.z);
        const dist = toMe.length();
        const pullDist = Math.min(n * cfg.pullPerArrow, Math.max(0, dist - cfg.minDistance));
        if (pullDist > 0.05) {
          const dest = t.position.clone().addScaledVector(toMe.normalize(), pullDist);
          dest.y = 0;
          this.world?.clampToBounds(dest, t.hitRadius ?? 1);
          t.pullTowards(dest, 0.12 + 0.03 * n, 0, vfx);
        }
      }
      t.applySlow?.(cfg.slow, cfg.slowDuration);
      this.spawnRingFlash(t.position.clone(), 2.2, 0.3);
    }

    soundFX.playPullWhoosh();
    camera?.addShake?.(0.15);
    return true;
  }

  // Hiệu ứng: các mũi tên bị giật bay ngược về tay Tiễn Nữ
  spawnReturningArrows(from, n) {
    const shots = [];
    for (let i = 0; i < n; i++) {
      const a = this.makeArrow(0.8);
      a.position.set(from.x + (Math.random() - 0.5) * 1.2, 2.3 + Math.random() * 1.2, from.z + (Math.random() - 0.5) * 1.2);
      this.scene.add(a);
      shots.push({ mesh: a, start: a.position.clone() });
    }
    this.addEffect(0.22, (k) => {
      const end = this.position.clone().setY(2.8);
      for (const s of shots) {
        s.mesh.position.lerpVectors(s.start, end, k * k);
        s.mesh.lookAt(end.x, s.mesh.position.y, end.z);
        s.mesh.rotateY(Math.PI); // đuôi tên bay trước (bị giật ngược)
        if (Math.random() < 0.5) this.spawnWindMote(s.mesh.position.clone(), 0.2, 0.2);
      }
    }, () => {
      for (const s of shots) this.scene.remove(s.mesh);
    });
  }

  // ---------- C: LÙI BƯỚC TIỄN VŨ ----------
  castRain(aim, targets, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = ARCHER_SKILLS.C;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));

    // Tốc biến lùi (bị giam trong Thánh Vực thì đứng nguyên, mưa tên vẫn rơi)
    if (!this.isMobilityLocked) {
      this.spawnRingFlash(this.position.clone(), 1.8, 0.25);
      const dest = this.position.clone().addScaledVector(dir, -cfg.blinkDistance);
      dest.y = 0;
      this.world?.clampToBounds(dest, this.hitRadius);
      this.isDashing = false;
      this.isGrounded = true;
      this.jumpVelocity = 0;
      this.position.copy(dest);
      this.group.position.copy(dest);
      this.spawnRingFlash(dest.clone(), 2.4, 0.3);
    }
    this.castPoseTimer = 0.3;

    // Vùng mưa: chữ nhật phía trước chỗ đứng mới
    const origin = this.position.clone().setY(0).addScaledVector(dir, cfg.rainOffset);
    const telegraph = new THREE.Mesh(new THREE.PlaneGeometry(cfg.rainWidth, cfg.rainLength), glowMat(this.fxWind, 0.18));
    telegraph.geometry.translate(0, cfg.rainLength / 2, 0);
    telegraph.rotation.order = 'YXZ';
    telegraph.rotation.y = Math.atan2(dir.x, dir.z);
    telegraph.rotation.x = Math.PI / 2;
    telegraph.position.set(origin.x, 0.06, origin.z);
    this.scene.add(telegraph);

    this.rains.push({ origin, dir, timer: 0, wave: 0, telegraph, targets });

    soundFX.playDash();
    soundFX.playLeapLaunch();
    camera?.addShake?.(0.2);
    return true;
  }

  // Chiêu né được: vùng mưa tên (còn đợt chưa rơi)
  dodgeHazards() {
    const cfg = ARCHER_SKILLS.C;
    return this.rains.map(rain => shapeHazard(
      rain,
      (pos, r) => this.inRain(rain, pos, r),
      cfg.firstWaveDelay + rain.wave * cfg.waveInterval - rain.timer
    ));
  }

  inRain(rain, pos, r) {
    const cfg = ARCHER_SKILLS.C;
    const side = new THREE.Vector3(rain.dir.z, 0, -rain.dir.x);
    const to = new THREE.Vector3(pos.x - rain.origin.x, 0, pos.z - rain.origin.z);
    const along = to.dot(rain.dir);
    const lateral = Math.abs(to.dot(side));
    return along >= -r && along <= cfg.rainLength + r && lateral <= cfg.rainWidth / 2 + r;
  }

  updateRain(rain, i, dt, vfx, targets, camera) {
    const cfg = ARCHER_SKILLS.C;
    rain.timer += dt;
    rain.telegraph.material.opacity = 0.14 + 0.08 * Math.sin(this.animTime * 20);
    const nextAt = cfg.firstWaveDelay + rain.wave * cfg.waveInterval;
    if (rain.timer >= nextAt) {
      rain.wave++;
      const list = targets ?? rain.targets;
      for (const t of this.getSkillTargets(list)) {
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        if (!this.inRain(rain, t.position, r)) continue;
        t.takeDamage(this.dmg(cfg.damagePerWave), 'ult', this);
        if (!t.isDead) this.addMarks(t, cfg.arrowsPerWave);
      }
      this.spawnFallingArrows(rain);
      soundFX.playGroundSlamImpact();
      camera?.addShake?.(0.12);
    }
    if (rain.wave >= cfg.waves) {
      // Chờ đợt tên cuối rơi xong rồi xoá vệt báo
      const tele = rain.telegraph;
      this.rains.splice(i, 1);
      this.addEffect(0.3, (k) => { tele.material.opacity = 0.2 * (1 - k); }, () => {
        this.scene.remove(tele);
        disposeTree(tele);
      });
    }
  }

  // Mỗi đợt: một loạt tên cắm xuống khắp vùng
  spawnFallingArrows(rain) {
    const cfg = ARCHER_SKILLS.C;
    const side = new THREE.Vector3(rain.dir.z, 0, -rain.dir.x);
    const drops = [];
    for (let i = 0; i < 16; i++) {
      const along = Math.random() * cfg.rainLength;
      const lat = (Math.random() - 0.5) * cfg.rainWidth;
      const ground = rain.origin.clone().addScaledVector(rain.dir, along).addScaledVector(side, lat);
      const a = this.makeArrow(1.1);
      a.rotation.x = Math.PI / 2; // mũi chĩa thẳng xuống
      a.position.set(ground.x, 14 + Math.random() * 4, ground.z);
      this.scene.add(a);
      drops.push({ mesh: a, y0: a.position.y });
    }
    this.addEffect(0.45, (k) => {
      const fall = Math.min(1, k / 0.55); // rơi trong ~0.25s rồi cắm lại trên đất
      for (const d of drops) {
        d.mesh.position.y = THREE.MathUtils.lerp(d.y0, 0.9, fall * fall);
        if (fall < 1 && Math.random() < 0.35) this.spawnWindMote(d.mesh.position.clone().setY(d.mesh.position.y + 1.2), 0.2, 0.18);
        if (fall >= 1 && !d.landed) {
          d.landed = true;
          const g = d.mesh.position.clone().setY(0.3);
          this.spawnWindMote(g, 0.6, 0.3);
          if (Math.random() < 0.4) this.spawnLeaves(g, 2, 1.2, 0.5);
        }
      }
    }, () => {
      for (const d of drops) this.scene.remove(d.mesh);
    });
  }

  // ---------- HIỆU ỨNG ----------
  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  // Lá xanh bay lả tả (bung ra từ pos)
  spawnLeaves(pos, n = 6, spread = 2, life = 0.8) {
    for (let i = 0; i < n; i++) {
      const leaf = new THREE.Mesh(leafGeo, new THREE.MeshBasicMaterial({ color: this.fxLeaves[i % this.fxLeaves.length], transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
      leaf.scale.setScalar(0.9 + Math.random() * 0.5);
      leaf.position.copy(pos);
      leaf.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.scene.add(leaf);
      const a = Math.random() * Math.PI * 2;
      const v = spread * (0.6 + Math.random() * 0.8);
      const vx = Math.sin(a) * v, vz = Math.cos(a) * v, vy = 1.5 + Math.random() * 2;
      const spin = (Math.random() - 0.5) * 0.4;
      const p0 = pos.clone();
      this.addEffect(life, (k) => {
        leaf.position.set(p0.x + vx * k, p0.y + vy * k - 2.5 * k * k, p0.z + vz * k);
        leaf.rotation.x += spin;
        leaf.rotation.z += spin * 0.7;
        leaf.material.opacity = 0.95 * (1 - k * k);
      }, () => { this.scene.remove(leaf); leaf.material.dispose(); });
    }
  }

  // Đốm gió mờ (vệt sau tên)
  spawnWindMote(pos, size = 0.18, life = 0.22) {
    const m = new THREE.Mesh(moteGeo, glowMat(this.fxWind, 0.6));
    m.position.copy(pos);
    m.scale.setScalar(size);
    this.scene.add(m);
    this.addEffect(life, (k) => {
      m.scale.setScalar(size * (1 - 0.6 * k));
      m.material.opacity = 0.6 * (1 - k);
    }, () => { this.scene.remove(m); m.material.dispose(); });
  }

  // Sợi xích hồn xanh nối 2 điểm (Câu Hồn Tiễn)
  spawnSoulChain(from, to, duration = 0.3) {
    const a = from.clone().setY(2.6), b = to.clone().setY(2.8);
    const seg = b.clone().sub(a);
    const len = Math.max(0.1, seg.length());
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 6), glowMat(this.fxWind, 0.9));
    beam.position.copy(a).addScaledVector(seg, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), seg.clone().normalize());
    beam.scale.y = len;
    this.scene.add(beam);
    // Các mắt xích sáng chạy dọc sợi
    const links = [];
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(moteGeo, glowMat(this.fxArc, 0.9));
      l.scale.setScalar(0.22);
      this.scene.add(l);
      links.push(l);
    }
    this.addEffect(duration, (k) => {
      beam.material.opacity = 0.9 * (1 - k);
      beam.scale.x = beam.scale.z = 1 + Math.sin(k * 30) * 0.3;
      links.forEach((l, i) => {
        const t = ((i / links.length) + k * 2) % 1; // chạy từ mục tiêu về tay
        l.position.lerpVectors(a, b, 1 - t);
        l.material.opacity = 0.9 * (1 - k);
      });
    }, () => {
      this.scene.remove(beam); beam.geometry.dispose(); beam.material.dispose();
      for (const l of links) { this.scene.remove(l); l.material.dispose(); }
    });
  }

  spawnRingFlash(pos, radius, duration) {
    const ring = new THREE.Mesh(ringGeo, glowMat(this.fxWind, 0.9));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.08, pos.z);
    ring.scale.setScalar(0.3);
    this.scene.add(ring);
    this.addEffect(duration, (k) => {
      ring.scale.setScalar(0.3 + radius * Math.sqrt(k));
      ring.material.opacity = 0.9 * (1 - k);
    }, () => {
      this.scene.remove(ring);
      ring.material.dispose();
    });
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    for (let i = this.arrows.length - 1; i >= 0; i--) this.updateArrow(this.arrows[i], i, dt, vfx, targets);
    for (let i = this.rains.length - 1; i >= 0; i--) this.updateRain(this.rains[i], i, dt, vfx, targets, camera);
    this.updateMarks(dt);
    this.updateZone(dt);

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
}
