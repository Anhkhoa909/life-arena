import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { FROST_SKILLS, FROST_STATS, CHAMPION, TOWER } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace, addBoots } from './modelParts.js';
import { shapeHazard } from './hazards.js';

// ========================================================
// TƯỚNG 9: BĂNG TÂM · HÀN THỦY Y NỮ (hỗ trợ nước & băng, người dùng chọn ý tưởng #2, 27/11/2026)
//  Đánh thường - Thủy Châu     : bắn giọt nước tầm xa
//  Nội tại Thủy Tức            : trúng tướng địch tích giọt nước; đủ 3 giọt thì phát kế tiếp là giọt lớn -
//                                trúng thì hồi máu cho bản thân / đồng đội ít máu nhất ở gần
//  Z - Băng Phong Vạn Lý       : đóng băng một vùng CỰC LỚN, kẻ địch trong vùng hơi chậm
//  X - Băng Liên               : hoa sen băng nở, sau 0.6s đóng băng (choáng) kẻ địch trong vùng
//  C - Song Triều Hợp Bích     : 2 bức tường sóng ép vào từ 2 bên, cuốn địch về giữa, đập nhau: sát thương + choáng;
//                                đồng đội bị sóng đi qua được hồi máu
// Máy khách chơi qua mạng (isPuppet) chỉ vẽ: không gây sát thương, không đẩy, không hồi máu.
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

// Phe Xanh: áo trắng xanh băng, viền lam; phe Đỏ: áo trắng hồng, viền hồng đậm
const FROST_PALETTES = {
  // 10/12/2026: da vàng ấm không ra chất "hàn băng", da trắng ánh xanh lại trông như ma
  // -> da trắng hồng tự nhiên; chất băng nằm ở tóc bạch kim ánh xanh, mắt xanh băng, trâm pha lê
  blue: { torso: 0xe3f4ff, legs: 0x6fb6e0, accent: 0x2f9dff, accentEmissive: 0x0a3f66, skin: 0xf4d9c6, hair: 0xc6e4ff },
  red: { torso: 0xfff0f4, legs: 0xe08aa3, accent: 0xff5c86, accentEmissive: 0x661028, skin: 0xf4d9c6, hair: 0xc6e4ff }
};

const ICE = 0xbfeeff;
const ICE_DEEP = 0x4fc3ff;
const WATER = 0x2f9dff;
const FOAM = 0xf2fbff;
const HEAL = 0x7dffcf;

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.9, 1, 48);
const circleGeo = new THREE.CircleGeometry(1, 48);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const shardGeo = new THREE.OctahedronGeometry(1, 0);
const coneGeo = new THREE.ConeGeometry(1, 1, 6);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
const SHARED = new Set([boxGeo, ringGeo, circleGeo, sphereGeo, shardGeo, coneGeo, cylGeo]);

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

function solidMat(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
}

function disposeTree(obj) {
  const mats = new Set();
  obj.traverse(o => {
    if (o.geometry && !SHARED.has(o.geometry)) o.geometry.dispose();
    if (o.material) mats.add(o.material);
  });
  for (const m of mats) m.dispose();
}

function flatMesh(geo, mat, y = 0.06) {
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  return m;
}

export class FrostHealer extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Gelia',
      ...opts,
      kit: FROST_SKILLS,
      stats: FROST_STATS,
      championId: 'frost',
      palette: FROST_PALETTES[team] || FROST_PALETTES.blue
    });
    this.shots = [];     // giọt nước đang bay (đánh thường)
    this.fields = [];    // vùng băng (Z)
    this.lotuses = [];   // hoa sen băng (X)
    this.frozen = [];    // khối băng bọc kẻ địch bị đóng băng
    this.tides = [];     // sóng ép (C)
    this.effects = [];   // hiệu ứng tạm: { timer, duration, delay, tick(k), dispose() }
    this.drops = 0;      // nội tại Thủy Tức
    this.onHeal = null;  // main.js gắn: hiện số hồi máu
  }

  // ---------- MÔ HÌNH: tóc dài bạc búi cao cài trâm băng, áo dài trắng, tay áo rộng, giọt nước lơ lửng ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;
    const hairMat = stdMat(this, P.hair, { emissive: 0x0e2a44, roughness: 0.35, metalness: 0.25 });
    const robeMat = stdMat(this, P.torso, { roughness: 0.7 });
    const skirtMat = stdMat(this, P.legs, { roughness: 0.7 });
    const accentMat = stdMat(this, P.accent, { emissive: P.accentEmissive, roughness: 0.35 });
    const iceMat = stdMat(this, ICE, { emissive: 0x2a6f8f, roughness: 0.15, metalness: 0.2 });

    addFace(this, this.head, { eye: 0x1f6fb8, brow: 0x7fa8cc, mouth: 0xb0605a, mood: 'calm' });

    // Tóc: đỉnh đầu + mái + 2 lọn mai + phần sau gáy dài xuống lưng
    box(this.head, hairMat, 1.38, 0.34, 1.38, 0, 0.72, 0);
    box(this.head, hairMat, 1.38, 0.24, 0.16, 0, 0.47, 0.62);
    for (const s of [-1, 1]) box(this.head, hairMat, 0.16, 1.15, 0.5, s * 0.64, 0.05, 0.3);
    box(this.head, hairMat, 1.38, 1.3, 0.3, 0, 0.05, -0.6);
    box(this.torso, hairMat, 1.3, 1.9, 0.22, 0, 0.0, -0.62); // tóc dài xoã sau lưng
    // Búi tóc cao + trâm cài + hoa băng
    box(this.head, hairMat, 0.6, 0.45, 0.6, 0, 1.05, -0.2);
    const pin = box(this.head, accentMat, 0.08, 0.08, 1.2, 0.2, 1.08, -0.2);
    pin.rotation.y = 0.6;
    const flower = new THREE.Mesh(shardGeo, iceMat);
    flower.scale.set(0.22, 0.3, 0.22);
    flower.position.set(-0.42, 0.95, 0.15);
    this.head.add(flower);

    // Áo dài: vạt dài như váy xoè + viền màu phe, đai lưng thắt nơ
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.5, 2.0, 8), skirtMat);
    skirt.position.y = -1.85;
    skirt.castShadow = true;
    this.torso.add(skirt);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(1.51, 1.53, 0.14, 8), accentMat);
    hem.position.y = -2.82;
    this.torso.add(hem);
    box(this.torso, accentMat, 2.06, 0.26, 1.06, 0, -0.75, 0);
    for (const s of [-1, 1]) {
      const ribbon = box(this.torso, accentMat, 0.14, 0.9, 0.06, s * 0.2, -1.2, -0.56);
      ribbon.rotation.z = s * 0.25;
    }
    // Cổ áo giao lĩnh (2 vạt chéo)
    for (const s of [-1, 1]) {
      const lapel = box(this.torso, accentMat, 0.16, 1.2, 0.06, s * 0.28, 0.35, 0.53);
      lapel.rotation.z = s * 0.45;
    }
    // Khăn choàng vai màu phe (nhìn từ camera trên cao vẫn thấy rõ) + vạt khăn buông sau lưng
    box(this.torso, accentMat, 2.3, 0.32, 1.25, 0, 0.92, 0);
    for (const s of [-1, 1]) box(this.torso, accentMat, 0.5, 0.3, 1.2, s * 1.2, 0.82, 0);
    const tail = box(this.torso, accentMat, 0.9, 1.6, 0.08, 0, -0.1, -0.78);
    tail.rotation.x = 0.12;

    // Tay áo rộng
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, robeMat, 1.3, 0.75, 1.3, 0, -0.4, 0);
      box(arm, accentMat, 1.32, 0.12, 1.32, 0, -0.8, 0);
    }
    addBoots(this, skirtMat);

    // Giọt nước lớn lơ lửng cạnh tay phải (sáng lên khi đủ giọt Thủy Tức)
    this.waterOrb = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: WATER, transparent: true, opacity: 0.75 }));
    this.waterOrb.scale.setScalar(0.35);
    this.waterOrb.position.set(1.6, 2.6, 0.6);
    this.group.add(this.waterOrb);
    this.orbHalo = new THREE.Mesh(sphereGeo, glowMat(ICE, 0));
    this.orbHalo.scale.setScalar(0.6);
    this.waterOrb.add(this.orbHalo);
  }

  // ---------- TIỆN ÍCH ----------
  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  clampAim(aim, range) {
    const dir = this.forwardTo(aim);
    const d = aim ? Math.min(range, horizontalDistance(this.position, aim)) : range;
    return this.position.clone().addScaledVector(dir, d).setY(0);
  }

  addEffect(duration, tick, dispose, delay = 0) {
    this.effects.push({ timer: 0, duration, delay, tick, dispose, started: false });
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castField(aimPoint, vfx, camera);
    if (key === 'X') return this.castLotus(aimPoint, vfx, camera);
    if (key === 'C') return this.castTide(aimPoint, vfx, camera);
    return false;
  }

  // Giữ tương thích với code gọi theo tên chiêu (bot, test)
  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  // Kẻ địch chiêu tác động được (không phải công trình)
  foes(targets) {
    return this.getSkillTargets(targets).filter(u => !u.isStructure && !u.isDead);
  }

  // Tướng phe mình (kể cả bản thân) - để hồi máu
  allyChampions() {
    const list = this.world ? this.world.alliesOf(this.team).filter(u => u.isChampion) : [];
    if (!list.includes(this) && !this.isDead) list.push(this);
    return list;
  }

  // ---------- NỘI TẠI: THỦY TỨC ----------
  get isCharged() {
    return this.drops >= FROST_SKILLS.PASSIVE.dropsNeeded;
  }

  // Số giọt nước hiện ở góc ô chiêu Z
  get stackCount() {
    return this.drops;
  }

  get stackSlot() {
    return 'Z';
  }

  addDrop() {
    if (this.isPuppet) return;
    this.drops = Math.min(FROST_SKILLS.PASSIVE.dropsNeeded, this.drops + 1);
  }

  // Hồi máu cho 1 tướng phe mình (chủ phòng tính; máy khách theo ảnh chụp)
  healUnit(u, amount) {
    if (this.isPuppet || !u || u.isDead || amount <= 0) return 0;
    const before = u.health.current;
    u.health.restore(amount);
    const got = u.health.current - before;
    if (got > 0 && u === this) this.onHeal?.(got);
    else if (got > 0) u.onHealedByAlly?.(got); // 2v2: đồng đội được hồi (main.js hiện số hồi máu)
    this.spawnHealFx(u.position.clone());
    return got;
  }

  // Giọt nước lớn: hồi cho tướng phe mình ít máu nhất (theo tỉ lệ) trong allyRange, tính cả bản thân
  healLowest() {
    const P = FROST_SKILLS.PASSIVE;
    let best = this;
    for (const u of this.allyChampions()) {
      if (u.isDead || horizontalDistance(u.position, this.position) > P.allyRange) continue;
      if (u.health.ratio < best.health.ratio) best = u;
    }
    return this.healUnit(best, P.heal);
  }

  die(killer = null) {
    super.die(killer);
    this.drops = 0;
  }

  respawn() {
    super.respawn();
    this.drops = 0;
  }

  // ---------- ĐÁNH THƯỜNG: THỦY CHÂU ----------
  // Bay thẳng theo hướng nhìn, trúng kẻ địch đầu tiên (kể cả trụ). Hỗ trợ ngắm như Pháp Sư.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = FROST_SKILLS.M1;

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
    const healing = this.isCharged;
    if (healing && !this.isPuppet) this.drops = 0; // dùng hết giọt nước
    const size = healing ? 0.62 : (finisher ? 0.45 : 0.32);
    const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: healing ? HEAL : WATER, transparent: true, opacity: 0.9 }));
    mesh.scale.setScalar(size);
    const halo = new THREE.Mesh(sphereGeo, glowMat(healing ? HEAL : ICE, 0.45));
    halo.scale.setScalar(1.6);
    mesh.add(halo);
    mesh.position.copy(this.position).addScaledVector(dir, 1.2).setY(2.6);
    this.scene.add(mesh);
    this.shots.push({
      mesh, dir, traveled: 0, healing, trailCd: 0,
      damage: finisher ? cfg.finisherDamage : cfg.damage, kind: finisher ? 'crit' : 'basic'
    });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = cfg.interval;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateShots(dt, vfx, targets) {
    const cfg = FROST_SKILLS.M1;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      const step = cfg.speed * dt;
      s.mesh.position.addScaledVector(s.dir, step);
      s.traveled += step;
      s.trailCd -= dt;
      if (s.trailCd <= 0) {
        s.trailCd = 0.04;
        this.spawnDroplet(s.mesh.position.clone(), s.healing ? HEAL : ICE, 0.12, 0.25);
      }
      let done = s.traveled >= cfg.range - 1.2; // bắn ra từ trước mặt 1.2m: tầm tính từ người
      for (const t of this.getAttackTargets(targets)) {
        if (t.isStructure && s.traveled > TOWER.siegeReach) continue; // không bắn trụ từ ngoài tầm trụ
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        if (horizontalDistance(s.mesh.position, t.position) > cfg.hitRadius + r) continue;
        t.takeDamage(s.damage, s.kind, this);
        if (s.healing) this.healLowest();
        else if (t.isChampion || t.isDummy) this.addDrop();
        this.spawnSplash(s.mesh.position.clone(), s.healing ? 1.6 : 1.0, s.healing ? HEAL : ICE);
        soundFX.playHitImpact(s.kind === 'crit');
        if (vfx) vfx.spawnHitSparks(s.mesh.position.clone());
        done = true;
        break;
      }
      if (done) {
        this.scene.remove(s.mesh);
        disposeTree(s.mesh);
        this.shots.splice(i, 1);
      }
    }
  }

  // ---------- Z: BĂNG PHONG VẠN LÝ - vùng băng cực lớn ----------
  castField(aim, vfx, camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = FROST_SKILLS.Z;
    const center = this.clampAim(aim, cfg.range);
    this.faceTowards(center);
    this.castPoseTimer = 0.25;

    const group = new THREE.Group();
    group.position.set(center.x, 0, center.z);
    const floor = flatMesh(circleGeo, solidMat(ICE, 0), 0.05);
    floor.scale.setScalar(cfg.radius);
    const sheen = flatMesh(circleGeo, glowMat(ICE_DEEP, 0), 0.06);
    sheen.scale.setScalar(cfg.radius * 0.7);
    const edge = flatMesh(ringGeo, glowMat(FOAM, 0), 0.08);
    edge.scale.setScalar(cfg.radius);
    group.add(floor, sheen, edge);
    // Vết nứt băng toả từ tâm
    const cracks = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.2;
      const len = cfg.radius * (0.55 + Math.random() * 0.4);
      const c = new THREE.Mesh(boxGeo, glowMat(FOAM, 0));
      c.scale.set(0.12, 0.02, len);
      c.position.set(Math.sin(a) * len / 2, 0.09, Math.cos(a) * len / 2);
      c.rotation.y = a;
      group.add(c);
      cracks.push(c);
    }
    // Gai băng mọc quanh mép
    const spikes = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const h = 1.2 + (i % 3) * 0.7;
      const sp = new THREE.Mesh(coneGeo, solidMat(i % 2 ? ICE : FOAM, 0.85));
      sp.position.set(Math.sin(a) * cfg.radius, 0, Math.cos(a) * cfg.radius);
      sp.rotation.set((Math.random() - 0.5) * 0.4, 0, (Math.random() - 0.5) * 0.4);
      sp.userData.h = h;
      sp.scale.set(0.35, 0.01, 0.35);
      group.add(sp);
      spikes.push(sp);
    }
    this.scene.add(group);
    this.fields.push({ center, timer: 0, group, floor, sheen, edge, cracks, spikes, snowCd: 0 });

    this.spawnSplash(center.clone(), 3, ICE);
    soundFX.playStunChime();
    camera?.addShake?.(0.12);
    return true;
  }

  updateFields(dt, targets) {
    const cfg = FROST_SKILLS.Z;
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      f.timer += dt;
      const appear = Math.min(1, f.timer / 0.35);
      const fade = Math.min(1, Math.max(0, (cfg.duration - f.timer) / 0.5));
      const k = appear * fade;
      f.floor.material.opacity = 0.22 * k;
      f.sheen.material.opacity = (0.08 + 0.04 * Math.sin(this.animTime * 3)) * k;
      f.edge.material.opacity = 0.8 * k;
      for (const c of f.cracks) c.material.opacity = 0.5 * k;
      for (const sp of f.spikes) {
        const h = sp.userData.h * appear * (0.3 + 0.7 * fade);
        sp.scale.y = Math.max(0.01, h);
        sp.position.y = h / 2;
      }
      // Tuyết rơi lất phất trong vùng
      f.snowCd -= dt;
      if (f.snowCd <= 0 && fade > 0.2) {
        f.snowCd = 0.05;
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * cfg.radius;
        this.spawnSnow(new THREE.Vector3(f.center.x + Math.sin(a) * r, 5 + Math.random() * 2, f.center.z + Math.cos(a) * r));
      }
      // Kẻ địch trong vùng: chậm (làm mới liên tục, ra khỏi vùng thì hết ngay)
      if (f.timer < cfg.duration) {
        for (const u of this.foes(targets)) {
          if (horizontalDistance(u.position, f.center) > cfg.radius + (u.hitRadius ?? CHAMPION.hitRadius)) continue;
          u.applySlow?.(cfg.slow, 0.15);
        }
      }
      if (f.timer >= cfg.duration) {
        this.scene.remove(f.group);
        disposeTree(f.group);
        this.fields.splice(i, 1);
      }
    }
  }

  // ---------- X: BĂNG LIÊN - hoa sen băng nở rồi đóng băng ----------
  castLotus(aim, vfx, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = FROST_SKILLS.X;
    const center = this.clampAim(aim, cfg.range);
    this.faceTowards(center);
    this.castPoseTimer = 0.25;

    const group = new THREE.Group();
    group.position.set(center.x, 0, center.z);
    const disc = flatMesh(circleGeo, glowMat(ICE_DEEP, 0.12), 0.07);
    disc.scale.setScalar(cfg.radius);
    const edge = flatMesh(ringGeo, glowMat(ICE, 0.9), 0.09);
    edge.scale.setScalar(cfg.radius);
    const fill = flatMesh(circleGeo, glowMat(ICE, 0.25), 0.08); // vùng sáng lan dần ra mép = đồng hồ đếm ngược
    fill.scale.setScalar(0.01);
    group.add(disc, edge, fill);
    // 2 tầng cánh sen khép lại, nở dần
    const petals = [];
    for (let layer = 0; layer < 2; layer++) {
      const n = layer ? 6 : 8;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + layer * 0.3;
        const pivot = new THREE.Group();
        pivot.rotation.y = a;
        const petal = new THREE.Mesh(shardGeo, solidMat(layer ? FOAM : ICE, 0.85));
        petal.scale.set(0.5, 0.12, layer ? 1.0 : 1.4);
        petal.position.z = layer ? 0.9 : 1.4;
        pivot.add(petal);
        pivot.userData.layer = layer;
        group.add(pivot);
        petals.push(pivot);
      }
    }
    const core = new THREE.Mesh(shardGeo, glowMat(FOAM, 0.9));
    core.scale.setScalar(0.4);
    core.position.y = 0.6;
    group.add(core);
    this.scene.add(group);
    this.lotuses.push({ center, timer: 0, fired: false, group, disc, edge, fill, petals, core });

    soundFX.playPullWhoosh();
    camera?.addShake?.(0.08);
    return true;
  }

  updateLotuses(dt, vfx, targets, camera) {
    const cfg = FROST_SKILLS.X;
    for (let i = this.lotuses.length - 1; i >= 0; i--) {
      const l = this.lotuses[i];
      l.timer += dt;
      const k = Math.min(1, l.timer / cfg.delay);
      l.fill.scale.setScalar(Math.max(0.01, cfg.radius * k));
      l.fill.material.opacity = 0.15 + 0.2 * k;
      l.core.rotation.y += dt * 4;
      l.core.position.y = 0.6 + 0.6 * k;
      // Cánh sen: khép (dựng đứng) -> nở xoè ra theo thời gian
      for (const p of l.petals) {
        const open = p.userData.layer ? k * 0.9 : k;
        p.children[0].rotation.x = -1.2 * (1 - open);
        p.scale.setScalar(0.6 + 0.6 * k);
      }
      if (!l.fired && l.timer >= cfg.delay) {
        l.fired = true;
        for (const u of this.foes(targets)) {
          const r = u.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(u.position, l.center) > cfg.radius + r) continue;
          u.takeDamage(cfg.damage, 'skill', this);
          if (!u.isDead) {
            u.applyStun?.(cfg.freeze, vfx);
            this.encase(u, cfg.freeze);
          }
        }
        this.spawnSplash(l.center.clone(), cfg.radius, ICE);
        this.spawnShards(l.center.clone(), 14, cfg.radius * 0.6);
        soundFX.playStunChime();
        soundFX.playEarthStomp();
        camera?.addShake?.(0.2);
      }
      if (l.fired) {
        const after = l.timer - cfg.delay;
        const fade = Math.max(0, 1 - after / 0.35);
        l.edge.material.opacity = 0.9 * fade;
        l.disc.material.opacity = 0.12 * fade;
        l.fill.material.opacity = 0.35 * fade;
        l.core.material.opacity = 0.9 * fade;
        for (const p of l.petals) p.children[0].material.opacity = 0.85 * fade;
        if (after >= 0.35) {
          this.scene.remove(l.group);
          disposeTree(l.group);
          this.lotuses.splice(i, 1);
        }
      }
    }
  }

  // Khối băng bọc kẻ địch bị đóng băng (cả 2 máy cùng vẽ theo hoa sen)
  encase(target, seconds) {
    const old = this.frozen.find(f => f.target === target);
    if (old) { old.timer = Math.max(old.timer, seconds); return; }
    const mesh = new THREE.Group();
    const block = new THREE.Mesh(boxGeo, solidMat(ICE, 0.45));
    block.scale.set(2.6, 5.4, 2.6);
    block.position.y = 2.7;
    const shine = new THREE.Mesh(boxGeo, glowMat(FOAM, 0.25));
    shine.scale.set(2.7, 5.5, 2.7);
    shine.position.y = 2.7;
    mesh.add(block, shine);
    for (let i = 0; i < 4; i++) {
      const sh = new THREE.Mesh(shardGeo, solidMat(i % 2 ? ICE : FOAM, 0.8));
      const a = (i / 4) * Math.PI * 2 + 0.4;
      sh.scale.set(0.4, 1.1, 0.4);
      sh.position.set(Math.sin(a) * 1.4, 0.6, Math.cos(a) * 1.4);
      sh.rotation.z = Math.sin(a) * 0.5;
      sh.rotation.x = Math.cos(a) * 0.5;
      mesh.add(sh);
    }
    this.scene.add(mesh);
    this.frozen.push({ target, timer: seconds, mesh });
  }

  updateFrozen(dt) {
    for (let i = this.frozen.length - 1; i >= 0; i--) {
      const f = this.frozen[i];
      f.timer -= dt;
      const t = f.target;
      f.mesh.position.set(t.position.x, t.position.y, t.position.z);
      f.mesh.visible = !this.world || this.world.canSee(this.team, t);
      if (f.timer <= 0 || t.isDead) {
        if (!t.isDead) this.spawnShards(t.position.clone().setY(2.5), 10, 1.5);
        this.scene.remove(f.mesh);
        disposeTree(f.mesh);
        this.frozen.splice(i, 1);
      }
    }
  }

  // ---------- C: SONG TRIỀU HỢP BÍCH - 2 sóng ép từ 2 bên ----------
  buildWall(cfg) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(boxGeo, solidMat(WATER, 0.55));
    body.scale.set(1.4, 3.2, cfg.wallLength);
    body.position.y = 1.6;
    const inner = new THREE.Mesh(boxGeo, glowMat(ICE_DEEP, 0.3));
    inner.scale.set(1.0, 2.6, cfg.wallLength * 0.96);
    inner.position.y = 1.4;
    const crest = new THREE.Mesh(boxGeo, solidMat(FOAM, 0.85));
    crest.scale.set(1.9, 0.5, cfg.wallLength * 1.02);
    crest.position.y = 3.3;
    g.add(body, inner, crest);
    // Đầu sóng uốn cong: các khối bọt so le trên đỉnh
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(sphereGeo, solidMat(FOAM, 0.8));
      f.scale.set(0.6, 0.4, 0.8);
      f.position.set(0, 3.6, -cfg.wallLength / 2 + (i + 0.5) * cfg.wallLength / 6);
      g.add(f);
    }
    return g;
  }

  castTide(aim, vfx, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = FROST_SKILLS.C;
    const dir = this.forwardTo(aim);
    const center = this.clampAim(aim, cfg.range);
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    this.faceTowards(center);
    this.castPoseTimer = 0.35;

    const yaw = Math.atan2(dir.x, dir.z);
    const walls = [-1, 1].map(sign => {
      const w = this.buildWall(cfg);
      w.rotation.y = yaw;
      w.userData.sign = sign;
      this.scene.add(w);
      return w;
    });
    // Vệt nước báo trước trên mặt đất (vùng 2 sóng sẽ quét)
    const markGroup = new THREE.Group();
    markGroup.position.set(center.x, 0, center.z);
    markGroup.rotation.y = yaw;
    const mark = flatMesh(new THREE.PlaneGeometry(cfg.sideDistance * 2, cfg.wallLength), glowMat(WATER, 0.18), 0.06);
    markGroup.add(mark);
    this.scene.add(markGroup);

    this.tides.push({ center, dir, side, timer: 0, crushed: false, walls, mark, markGroup, healed: new Set(), sprayCd: 0 });
    this.spawnSplash(center.clone().addScaledVector(side, cfg.sideDistance), 2.2, WATER);
    this.spawnSplash(center.clone().addScaledVector(side, -cfg.sideDistance), 2.2, WATER);
    soundFX.playPullWhoosh();
    camera?.addShake?.(0.15);
    return true;
  }

  // Khoảng cách từ đường giữa tới mỗi bức tường sóng (giảm dần về 0, nhanh dần)
  tideOffset(t) {
    const cfg = FROST_SKILLS.C;
    const k = Math.min(1, t.timer / cfg.travelTime);
    return cfg.sideDistance * (1 - k * k);
  }

  // Toạ độ của pos trong hệ của sóng: along (dọc hướng ngắm), lat (ngang, dương = phía tường +side)
  tideLocal(t, pos) {
    const x = pos.x - t.center.x, z = pos.z - t.center.z;
    return { along: x * t.dir.x + z * t.dir.z, lat: x * t.side.x + z * t.side.z };
  }

  updateTides(dt, vfx, targets, camera) {
    const cfg = FROST_SKILLS.C;
    const halfL = cfg.wallLength / 2;
    for (let i = this.tides.length - 1; i >= 0; i--) {
      const t = this.tides[i];
      t.timer += dt;
      const s = this.tideOffset(t);

      if (!t.crushed) {
        // Đẩy kẻ địch nằm giữa 2 sóng về phía đường giữa (chủ phòng; máy khách theo ảnh chụp)
        for (const u of this.foes(targets)) {
          if (u.isUnstoppable || this.isPuppet) continue;
          const r = u.hitRadius ?? CHAMPION.hitRadius;
          const { along, lat } = this.tideLocal(t, u.position);
          if (Math.abs(along) > halfL + r || Math.abs(lat) > cfg.sideDistance + r) continue;
          const limit = Math.max(0, s - r);
          if (Math.abs(lat) <= limit) continue; // sóng chưa chạm tới
          const nl = Math.sign(lat) * limit;
          u.position.x = t.center.x + t.dir.x * along + t.side.x * nl;
          u.position.z = t.center.z + t.dir.z * along + t.side.z * nl;
          this.world?.clampToBounds(u.position, r);
        }
        // Đồng đội (kể cả bản thân) bị sóng đi qua: hồi máu 1 lần
        for (const u of this.allyChampions()) {
          if (t.healed.has(u)) continue;
          const { along, lat } = this.tideLocal(t, u.position);
          if (Math.abs(along) > halfL + 1 || Math.abs(lat) > cfg.sideDistance) continue;
          if (Math.abs(lat) < s - 1) continue;
          t.healed.add(u);
          this.healUnit(u, cfg.allyHeal);
        }
      }

      // Vị trí 2 bức tường
      for (const w of t.walls) {
        const sign = w.userData.sign;
        w.position.set(t.center.x + t.side.x * s * sign, 0, t.center.z + t.side.z * s * sign);
        if (!t.crushed) w.scale.y = 0.6 + 0.4 * Math.min(1, t.timer / 0.15);
      }
      t.sprayCd -= dt;
      if (!t.crushed && t.sprayCd <= 0) {
        t.sprayCd = 0.04;
        for (const w of t.walls) {
          const p = w.position.clone().addScaledVector(t.dir, (Math.random() - 0.5) * cfg.wallLength).setY(3.4);
          this.spawnDroplet(p, Math.random() < 0.5 ? FOAM : ICE, 0.2, 0.35);
        }
      }

      // 2 sóng đập vào nhau
      if (!t.crushed && t.timer >= cfg.travelTime) {
        t.crushed = true;
        for (const u of this.foes(targets)) {
          const r = u.hitRadius ?? CHAMPION.hitRadius;
          const { along, lat } = this.tideLocal(t, u.position);
          if (Math.abs(along) > halfL + r || Math.abs(lat) > cfg.crushHalfWidth + r) continue;
          u.takeDamage(cfg.damage, 'ult', this);
          if (!u.isDead) u.applyStun?.(cfg.stun, vfx);
          if (vfx) vfx.spawnHitSparks(u.position.clone().setY(2.6));
        }
        this.spawnCrash(t);
        soundFX.playEarthStomp();
        soundFX.playHitImpact(true);
        camera?.addShake?.(0.3);
      }

      if (t.crushed) {
        const after = t.timer - cfg.travelTime;
        const fade = Math.max(0, 1 - after / 0.3);
        for (const w of t.walls) {
          w.scale.y = Math.max(0.01, fade);
          w.traverse(o => { if (o.material) o.material.opacity = Math.min(o.material.opacity, 0.85 * fade); });
        }
        t.mark.material.opacity = 0.18 * fade;
        if (after >= 0.3) {
          for (const w of t.walls) { this.scene.remove(w); disposeTree(w); }
          this.scene.remove(t.markGroup);
          disposeTree(t.markGroup);
          this.tides.splice(i, 1);
        }
      }
    }
  }

  // Bot né: hoa sen chưa nở (có vệt báo, phản xạ như người), sóng chưa đập nhau
  dodgeHazards() {
    const list = [];
    const X = FROST_SKILLS.X;
    for (const l of this.lotuses) {
      if (l.fired) continue;
      const c = l.center;
      list.push(shapeHazard(l, (pos, r) => horizontalDistance(pos, c) <= X.radius + r, X.delay - l.timer, true));
    }
    const C = FROST_SKILLS.C;
    for (const t of this.tides) {
      if (t.crushed) continue;
      const s = this.tideOffset(t);
      list.push(shapeHazard(t, (pos, r) => {
        const { along, lat } = this.tideLocal(t, pos);
        return Math.abs(along) <= C.wallLength / 2 + r && Math.abs(lat) <= s + r;
      }, C.travelTime - t.timer));
    }
    return list;
  }

  // ---------- HIỆU ỨNG ----------
  // Bọt nước bắn toả (vòng + giọt văng)
  spawnSplash(pos, radius, color) {
    const ring = flatMesh(ringGeo, glowMat(color, 0.9), 0.1);
    ring.position.x = pos.x;
    ring.position.z = pos.z;
    const disc = flatMesh(circleGeo, glowMat(color, 0.35), 0.08);
    disc.position.x = pos.x;
    disc.position.z = pos.z;
    this.scene.add(ring, disc);
    const n = Math.min(14, 5 + Math.round(radius * 2));
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 4;
      this.spawnDroplet(new THREE.Vector3(pos.x, 0.8 + Math.random(), pos.z), i % 2 ? FOAM : color, 0.18, 0.45,
        new THREE.Vector3(Math.sin(a) * sp, 5 + Math.random() * 4, Math.cos(a) * sp));
    }
    this.addEffect(0.4, (k) => {
      const r = radius * (0.3 + 0.7 * Math.sqrt(k));
      ring.scale.setScalar(r);
      disc.scale.setScalar(r * 0.9);
      ring.material.opacity = 0.9 * (1 - k);
      disc.material.opacity = 0.35 * (1 - k);
    }, () => { for (const m of [ring, disc]) { this.scene.remove(m); m.material.dispose(); } });
  }

  // Giọt nước / bông tuyết nhỏ: bay theo vel (có trọng lực) hoặc đứng yên rồi mờ dần
  spawnDroplet(pos, color, size, life, vel = null) {
    const d = new THREE.Mesh(sphereGeo, solidMat(color, 0.85));
    d.scale.setScalar(size);
    d.position.copy(pos);
    this.scene.add(d);
    const v = vel ? vel.clone() : null;
    let last = 0;
    this.addEffect(life, (k) => {
      const step = (k - last) * life;
      last = k;
      if (v) {
        v.y -= 18 * step;
        d.position.addScaledVector(v, step);
        if (d.position.y < 0.1) d.position.y = 0.1;
      }
      d.scale.setScalar(size * (1 - 0.6 * k));
      d.material.opacity = 0.85 * (1 - k);
    }, () => { this.scene.remove(d); d.material.dispose(); });
  }

  // Bông tuyết rơi trong vùng băng
  spawnSnow(pos) {
    const f = new THREE.Mesh(shardGeo, solidMat(FOAM, 0.9));
    f.scale.setScalar(0.12);
    f.position.copy(pos);
    this.scene.add(f);
    const drift = (Math.random() - 0.5) * 1.2;
    let last = 0;
    this.addEffect(1.2, (k) => {
      const step = (k - last) * 1.2;
      last = k;
      f.position.y -= 4.5 * step;
      f.position.x += drift * step;
      f.rotation.y += 4 * step;
      f.material.opacity = 0.9 * Math.min(1, (1 - k) * 3);
    }, () => { this.scene.remove(f); f.material.dispose(); });
  }

  // Mảnh băng văng ra (vỡ băng)
  spawnShards(pos, n, spread) {
    for (let i = 0; i < n; i++) {
      const sh = new THREE.Mesh(shardGeo, solidMat(i % 2 ? ICE : FOAM, 0.9));
      sh.scale.set(0.18, 0.35, 0.18);
      sh.position.set(pos.x, Math.max(0.6, pos.y), pos.z);
      this.scene.add(sh);
      const a = Math.random() * Math.PI * 2;
      const sp = spread * (1.5 + Math.random() * 2);
      const v = new THREE.Vector3(Math.sin(a) * sp, 6 + Math.random() * 5, Math.cos(a) * sp);
      let last = 0;
      this.addEffect(0.55, (k) => {
        const step = (k - last) * 0.55;
        last = k;
        v.y -= 22 * step;
        sh.position.addScaledVector(v, step);
        if (sh.position.y < 0.15) { sh.position.y = 0.15; v.set(v.x * 0.5, 0, v.z * 0.5); }
        sh.rotation.x += 10 * step;
        sh.rotation.z += 8 * step;
        sh.material.opacity = 0.9 * (1 - k * k);
      }, () => { this.scene.remove(sh); sh.material.dispose(); });
    }
  }

  // 2 sóng đập nhau: cột nước vọt lên + vòng sóng toả + mưa bọt
  spawnCrash(t) {
    const cfg = FROST_SKILLS.C;
    const pos = t.center;
    const column = new THREE.Mesh(cylGeo, solidMat(WATER, 0.6));
    column.position.set(pos.x, 0, pos.z);
    column.rotation.y = Math.atan2(t.dir.x, t.dir.z);
    const foam = new THREE.Mesh(cylGeo, glowMat(FOAM, 0.5));
    foam.position.copy(column.position);
    foam.rotation.y = column.rotation.y;
    this.scene.add(column, foam);
    this.addEffect(0.6, (k) => {
      const h = 7 * Math.sin(Math.PI * Math.min(1, k * 1.2));
      column.scale.set(1.6, Math.max(0.01, h), cfg.wallLength * 0.5);
      column.position.y = h / 2;
      foam.scale.set(2.0, Math.max(0.01, h * 1.05), cfg.wallLength * 0.55);
      foam.position.y = h / 2;
      column.material.opacity = 0.6 * (1 - k);
      foam.material.opacity = 0.5 * (1 - k);
    }, () => { for (const m of [column, foam]) { this.scene.remove(m); m.material.dispose(); } });
    for (const along of [-cfg.wallLength * 0.3, 0, cfg.wallLength * 0.3]) {
      this.spawnSplash(pos.clone().addScaledVector(t.dir, along), cfg.crushHalfWidth * 2.2, WATER);
    }
  }

  // Hồi máu: vòng xanh ngọc dưới chân + đốm sáng bay lên
  spawnHealFx(pos) {
    const ring = flatMesh(ringGeo, glowMat(HEAL, 0.9), 0.1);
    ring.position.x = pos.x;
    ring.position.z = pos.z;
    this.scene.add(ring);
    this.addEffect(0.5, (k) => {
      ring.scale.setScalar(1.2 + 1.4 * k);
      ring.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(ring); ring.material.dispose(); });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.spawnDroplet(new THREE.Vector3(pos.x + Math.sin(a) * 1.1, 0.8, pos.z + Math.cos(a) * 1.1), HEAL, 0.16, 0.6,
        new THREE.Vector3(0, 12, 0));
    }
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    this.updateShots(dt, vfx, targets);
    this.updateFields(dt, targets);
    this.updateLotuses(dt, vfx, targets, camera);
    this.updateFrozen(dt);
    this.updateTides(dt, vfx, targets, camera);

    // Giọt nước cạnh tay: lơ lửng, đủ giọt Thủy Tức thì to & sáng xanh ngọc
    if (this.waterOrb) {
      const charged = this.isCharged && !this.isDead;
      this.waterOrb.position.y = 2.6 + 0.25 * Math.sin(this.animTime * 3);
      this.waterOrb.scale.setScalar((charged ? 0.5 : 0.3 + 0.04 * this.drops) * (1 + 0.06 * Math.sin(this.animTime * 6)));
      this.waterOrb.material.color.setHex(charged ? HEAL : WATER);
      this.orbHalo.material.opacity = charged ? 0.35 + 0.15 * Math.sin(this.animTime * 8) : 0.08 * this.drops;
      this.waterOrb.visible = !this.isDead;
    }

    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      if (e.delay > 0) { e.delay -= dt; continue; }
      e.timer += dt;
      const k = Math.min(1, e.timer / e.duration);
      e.tick(k);
      if (k >= 1) {
        e.dispose();
        this.effects.splice(i, 1);
      }
    }
  }

  // ---------- TƯ THẾ: giơ 2 tay ra trước khi niệm chiêu ----------
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (this.castPoseTimer > 0) {
      const k = Math.min(1, 20 * dt);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -1.7, k);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -1.7, k);
    }
  }

  // ---------- CHƠI QUA MẠNG ----------
  netExt() {
    return { wd: this.drops };
  }

  applyNetExt(ext) {
    this.drops = ext.wd ?? 0;
  }
}
