import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { BELL_SKILLS, BELL_STATS, CHAMPION, TOWER } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addFace, addBoots } from './modelParts.js';

// ========================================================
// TƯỚNG 12: CAMPA · NGÂN CHUNG THÁNH NỮ (hỗ trợ hào quang: hồi máu + tăng giáp, người dùng chọn hướng #2, 05/12/2026)
//  Đánh thường - Ngân Âm        : bắn nốt nhạc tầm xa
//  Nội tại Thánh Âm Hộ Thể      : hào quang quanh người - bản thân & đồng đội ở gần +giáp
//  Z - Ngân Chuông Chấn         : sóng âm hình cung bay thẳng: kẻ địch mất máu + chậm, phe mình bị sóng đi qua hồi máu
//  X - Hộ Thể Kim Chung         : chuông vàng úp lên đồng đội gần điểm ngắm (hoặc bản thân): +giáp, giải khống chế;
//                                 chuông chạm đất đẩy lùi + sát thương kẻ địch sát cạnh
//  C - Thánh Ca Vạn Hưởng       : vùng thánh ca: phe mình hồi máu + giáp, kẻ địch chậm + mất máu theo nhịp
// Giáp từ buff: RobloxCharacter.applyArmorBuff (dùng chung cho mọi tướng), tính trong itemHit (economy.js).
// Máy khách chơi qua mạng (isPuppet) chỉ vẽ: không gây sát thương, không đẩy, không hồi máu, không buff.
// Hiệu ứng KHÔNG gắn đèn (thêm/bớt đèn làm Three.js biên dịch lại shader -> khựng hình).
// ========================================================

const K = BELL_SKILLS;

// Phe Xanh: áo trắng viền vàng + lam; phe Đỏ: áo trắng viền vàng + đỏ son
const BELL_PALETTES = {
  blue: { torso: 0xfff8e8, legs: 0x8fb3e8, accent: 0x3a8dff, accentEmissive: 0x0a2f66, skin: 0xf5cd30, hair: 0xffe9a8 },
  red: { torso: 0xfff4ec, legs: 0xe8a08f, accent: 0xff4d5e, accentEmissive: 0x661018, skin: 0xf5cd30, hair: 0xffe9a8 }
};

const GOLD = 0xffd76a;
const GOLD_DEEP = 0xffb02e;
const LIGHT = 0xfff6d8;
const HEAL = 0x9dffb0;

const ringGeo = new THREE.RingGeometry(0.9, 1, 56);
const circleGeo = new THREE.CircleGeometry(1, 56);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);
const noteGeo = new THREE.OctahedronGeometry(1, 0);
const bellGeo = new THREE.CylinderGeometry(0.55, 1, 1.25, 20, 1, true); // thân chuông: miệng loe
const capGeo = new THREE.SphereGeometry(0.55, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const SHARED = new Set([ringGeo, circleGeo, sphereGeo, noteGeo, bellGeo, capGeo]);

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

// Quả chuông (thân loe + chỏm + quai + quả lắc) - dùng cho chuông cầm tay, chuông úp X, chuông giữa vùng C
function buildBell(bodyMat, rimMat) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(bellGeo, bodyMat);
  body.position.y = 0.62;
  const cap = new THREE.Mesh(capGeo, bodyMat);
  cap.position.y = 1.24;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 24), rimMat);
  rim.rotation.x = Math.PI / 2;
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 6, 12), rimMat);
  loop.position.y = 1.85;
  const clapper = new THREE.Mesh(sphereGeo, rimMat);
  clapper.scale.setScalar(0.2);
  clapper.position.y = 0.15;
  g.add(body, cap, rim, loop, clapper);
  return g;
}

export class BellPriestess extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Campa',
      ...opts,
      kit: BELL_SKILLS,
      stats: BELL_STATS,
      championId: 'bell',
      palette: BELL_PALETTES[team] || BELL_PALETTES.blue
    });
    this.shots = [];     // nốt nhạc đang bay (đánh thường)
    this.waves = [];     // sóng âm (Z)
    this.wards = [];     // chuông vàng úp lên đồng đội (X)
    this.hymns = [];     // vùng thánh ca (C)
    this.effects = [];   // hiệu ứng tạm: { timer, duration, delay, tick(k), dispose() }
    this.onHeal = null;  // main.js gắn: hiện số hồi máu
  }

  // ---------- MÔ HÌNH: tóc vàng nhạt tết dài, vòng sáng trên đầu, áo choàng trắng viền vàng, chuông vàng cầm tay ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;
    const hairMat = stdMat(this, P.hair, { roughness: 0.5 });
    const robeMat = stdMat(this, P.torso, { roughness: 0.7 });
    const skirtMat = stdMat(this, P.legs, { roughness: 0.7 });
    const accentMat = stdMat(this, P.accent, { emissive: P.accentEmissive, roughness: 0.35 });
    const goldMat = stdMat(this, GOLD, { emissive: 0x6a4a00, roughness: 0.25, metalness: 0.6 });

    addFace(this, this.head, { eye: 0x5a3a12, brow: 0xc9a050, mood: 'calm', blush: 0xffb8a8 });

    // Tóc: đỉnh + mái + 2 bên + sau gáy, bím tóc dài sau lưng
    box(this.head, hairMat, 1.38, 0.34, 1.38, 0, 0.72, 0);
    box(this.head, hairMat, 1.38, 0.22, 0.16, 0, 0.48, 0.62);
    for (const s of [-1, 1]) box(this.head, hairMat, 0.16, 1.0, 0.6, s * 0.64, 0.1, 0.25);
    box(this.head, hairMat, 1.38, 1.2, 0.3, 0, 0.1, -0.6);
    for (let i = 0; i < 4; i++) box(this.torso, hairMat, 0.42 - i * 0.05, 0.5, 0.36, 0, 0.6 - i * 0.48, -0.66);
    box(this.torso, accentMat, 0.3, 0.14, 0.4, 0, -1.3, -0.66); // nơ buộc bím màu phe

    // Vòng sáng lơ lửng trên đầu (vàng)
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 6, 28), goldMat);
    this.halo.rotation.x = Math.PI / 2;
    this.halo.position.y = 1.35;
    this.head.add(this.halo);

    // Áo choàng dài xoè + viền vàng + đai màu phe
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.55, 2.0, 8), robeMat);
    skirt.position.y = -1.85;
    skirt.castShadow = true;
    this.torso.add(skirt);
    const hem = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.58, 0.16, 8), goldMat);
    hem.position.y = -2.82;
    this.torso.add(hem);
    const under = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.5, 0.3, 8), skirtMat);
    under.position.y = -2.6;
    this.torso.add(under);
    box(this.torso, accentMat, 2.06, 0.26, 1.06, 0, -0.75, 0);
    box(this.torso, goldMat, 0.36, 0.36, 0.08, 0, -0.75, 0.54); // khoá đai
    // Khăn choàng vai vàng (nhìn từ camera cao vẫn thấy rõ) + áo khoác ngoài màu phe sau lưng
    box(this.torso, goldMat, 2.3, 0.28, 1.2, 0, 0.92, 0);
    for (const s of [-1, 1]) box(this.torso, accentMat, 0.5, 0.3, 1.18, s * 1.2, 0.8, 0);
    const cape = box(this.torso, accentMat, 1.9, 2.6, 0.08, 0, -0.5, -0.6);
    cape.rotation.x = 0.1;
    // Dải vàng giữa ngực
    box(this.torso, goldMat, 0.22, 1.5, 0.06, 0, 0.1, 0.53);

    // Tay áo loe
    for (const arm of [this.leftArm, this.rightArm]) {
      box(arm, robeMat, 1.25, 0.7, 1.25, 0, -0.45, 0);
      box(arm, goldMat, 1.27, 0.12, 1.27, 0, -0.82, 0);
    }
    addBoots(this, skirtMat);

    // Chuông vàng cầm ở tay phải (rung khi niệm chiêu)
    // Chuông cầm tay: tay nắm quai ở trên, thân chuông treo dưới nắm tay, miệng chúc xuống
    // (buildBell vốn dựng quai ở trên - đừng lật). handBell là điểm treo ở nắm tay: lắc chuông quanh quai.
    const bell = buildBell(goldMat, stdMat(this, GOLD_DEEP, { emissive: 0x5a3000, roughness: 0.3, metalness: 0.5 }));
    bell.scale.setScalar(0.42);
    bell.position.y = -1.85 * 0.42; // quai (y = 1.85) đúng ngay điểm treo
    this.handBell = new THREE.Group();
    this.handBell.position.set(0, -0.95, 0.1);
    this.handBell.add(bell);
    this.rightArm.add(this.handBell);

    // Vòng hào quang dưới chân (nội tại) - mờ, nhịp theo tiếng chuông
    this.auraRing = flatMesh(ringGeo, glowMat(GOLD, 0.0), 0.07);
    this.auraRing.scale.setScalar(K.PASSIVE.radius);
    this.group.add(this.auraRing);
    this.auraDisc = flatMesh(circleGeo, glowMat(LIGHT, 0.0), 0.05);
    this.auraDisc.scale.setScalar(K.PASSIVE.radius);
    this.group.add(this.auraDisc);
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
    this.effects.push({ timer: 0, duration, delay, tick, dispose });
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castWave(aimPoint, vfx, camera);
    if (key === 'X') return this.castWard(aimPoint, vfx, targets, camera);
    if (key === 'C') return this.castHymn(aimPoint, vfx, targets, camera);
    return false;
  }

  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera, aim = null) { return this.castSkill('C', aim, vfx, targets, camera); }

  // Kẻ địch chiêu tác động được (không phải công trình)
  foes(targets) {
    return this.getSkillTargets(targets).filter(u => !u.isStructure && !u.isDead);
  }

  // Tướng phe mình còn sống (kể cả bản thân)
  allyChampions() {
    const list = this.world ? this.world.alliesOf(this.team).filter(u => u.isChampion && !u.isDead) : [];
    if (!list.includes(this) && !this.isDead) list.push(this);
    return list;
  }

  // Hồi máu cho 1 tướng phe mình (chủ phòng tính; máy khách theo ảnh chụp)
  healUnit(u, amount, fx = true) {
    if (this.isPuppet || !u || u.isDead || amount <= 0) return 0;
    const before = u.health.current;
    u.health.restore(amount);
    const got = u.health.current - before;
    if (got > 0 && u === this) this.onHeal?.(got);
    else if (got > 0) u.onHealedByAlly?.(got); // 2v2: đồng đội được hồi (main.js hiện số hồi máu)
    if (fx) this.spawnHealFx(u.position.clone());
    return got;
  }

  die(killer = null) {
    super.die(killer);
    for (const w of this.wards) w.timer = Math.min(w.timer, 0.2); // chết thì chuông tan nhanh
  }

  // ---------- NỘI TẠI: THÁNH ÂM HỘ THỂ ----------
  // Làm mới liên tục (0.25s) -> ra khỏi hào quang là hết ngay
  updateAura(dt) {
    if (this.isDead || this.isPuppet) return;
    const P = K.PASSIVE;
    for (const u of this.allyChampions()) {
      if (horizontalDistance(u.position, this.position) > P.radius + (u.hitRadius ?? CHAMPION.hitRadius)) continue;
      u.applyArmorBuff?.('bellAura', P.armor, 0.25);
    }
  }

  // ---------- ĐÁNH THƯỜNG: NGÂN ÂM ----------
  // Nốt nhạc bay thẳng theo hướng nhìn, trúng kẻ địch đầu tiên (kể cả trụ). Hỗ trợ ngắm như Băng Tâm.
  punch(vfx, targets) {
    if (!this.canAct || this.isPunching || this.isBusy || this.attackCooldown > 0) return false;
    if (this.isParalyzed && !this.replaying) return false;
    const cfg = K.M1;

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
    const mesh = new THREE.Mesh(noteGeo, new THREE.MeshBasicMaterial({ color: finisher ? GOLD_DEEP : GOLD, transparent: true, opacity: 0.95 }));
    mesh.scale.set(finisher ? 0.42 : 0.3, finisher ? 0.55 : 0.4, finisher ? 0.42 : 0.3);
    const halo = new THREE.Mesh(sphereGeo, glowMat(LIGHT, 0.4));
    halo.scale.setScalar(1.5);
    mesh.add(halo);
    mesh.position.copy(this.position).addScaledVector(dir, 1.2).setY(2.6);
    this.scene.add(mesh);
    this.shots.push({
      mesh, dir, traveled: 0, trailCd: 0,
      damage: finisher ? cfg.finisherDamage : cfg.damage, kind: finisher ? 'crit' : 'basic'
    });

    this.isPunching = true;
    this.punchTimer = 0.22;
    this.attackCooldown = cfg.interval;
    this.ringTimer = 0.25;
    soundFX.playPunchWhoosh(this.comboIndex);
    this.comboIndex = (this.comboIndex + 1) % 4;
    this.comboTimer = 1.5;
    return true;
  }

  updateShots(dt, vfx, targets) {
    const cfg = K.M1;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      const step = cfg.speed * dt;
      s.mesh.position.addScaledVector(s.dir, step);
      s.mesh.rotation.y += dt * 10;
      s.mesh.position.y = 2.6 + 0.25 * Math.sin(s.traveled * 1.4); // nốt nhạc nhấp nhô
      s.traveled += step;
      s.trailCd -= dt;
      if (s.trailCd <= 0) {
        s.trailCd = 0.05;
        this.spawnMote(s.mesh.position.clone(), LIGHT, 0.1, 0.3);
      }
      let done = s.traveled >= cfg.range - 1.2; // bắn ra từ trước mặt 1.2m: tầm tính từ người
      for (const t of this.getAttackTargets(targets)) {
        if (t.isStructure && s.traveled > TOWER.siegeReach) continue; // không bắn trụ từ ngoài tầm trụ
        const r = t.hitRadius ?? CHAMPION.hitRadius;
        if (horizontalDistance(s.mesh.position, t.position) > cfg.hitRadius + r) continue;
        t.takeDamage(s.damage, s.kind, this);
        this.spawnChime(s.mesh.position.clone(), s.kind === 'crit' ? 1.4 : 0.9, GOLD);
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

  // ---------- Z: NGÂN CHUÔNG CHẤN - sóng âm hình cung ----------
  // Nửa bề rộng sóng khi đã bay được d mét
  waveHalfWidth(d) {
    return K.Z.widthStart + (K.Z.widthEnd - K.Z.widthStart) * Math.min(1, d / K.Z.range);
  }

  castWave(aim, vfx, camera) {
    if (!this.beginCast('Z')) return false;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.2;
    this.ringTimer = 0.4;

    const origin = this.position.clone().setY(0);
    const group = new THREE.Group();
    group.position.copy(origin);
    group.rotation.y = Math.atan2(dir.x, dir.z);
    // 3 vòng cung lồng nhau (sóng âm) - nửa vòng tròn hướng về trước
    const arcs = [];
    for (let i = 0; i < 3; i++) {
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.09 - i * 0.02, 6, 28, Math.PI * 0.8),
        glowMat(i === 0 ? GOLD : LIGHT, 0.9 - i * 0.25)
      );
      arc.rotation.x = Math.PI / 2;
      arc.rotation.z = Math.PI * 0.1; // cung 0.1π..0.9π -> sau khi lật nằm ngang thì mở về phía trước (+Z cục bộ)
      arc.userData.lag = i * 0.9;
      group.add(arc);
      arcs.push(arc);
    }
    this.scene.add(group);
    this.waves.push({ origin, dir, traveled: 0, group, arcs, hit: new Set(), healed: new Set([this]), moteCd: 0 });

    // Rung chuông: bản thân hồi máu ngay
    this.healUnit(this, K.Z.heal);
    this.spawnChime(origin.clone(), 2.2, GOLD);
    soundFX.playStunChime();
    camera?.addShake?.(0.08);
    return true;
  }

  updateWaves(dt, vfx, targets) {
    const cfg = K.Z;
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      w.traveled = Math.min(cfg.range, w.traveled + cfg.speed * dt);
      const front = w.traveled;
      const half = this.waveHalfWidth(front);
      // Vẽ: các vòng cung đi theo đầu sóng, to dần theo bề rộng
      for (const a of w.arcs) {
        const d = Math.max(0.3, front - a.userData.lag);
        a.position.set(0, 1.4, d - this.waveHalfWidth(d) * 0.6);
        a.scale.setScalar(this.waveHalfWidth(d));
      }
      const k = front / cfg.range;
      for (const a of w.arcs) a.material.opacity = Math.max(0, (0.9 - a.userData.lag * 0.25) * (1 - k * k));
      w.moteCd -= dt;
      if (w.moteCd <= 0) {
        w.moteCd = 0.03;
        const side = new THREE.Vector3(w.dir.z, 0, -w.dir.x);
        const p = w.origin.clone().addScaledVector(w.dir, front).addScaledVector(side, (Math.random() - 0.5) * 2 * half).setY(1 + Math.random() * 1.5);
        this.spawnMote(p, Math.random() < 0.5 ? GOLD : LIGHT, 0.12, 0.35);
      }

      // Trúng: đơn vị nằm trong dải sóng đã quét qua (tính từ người tới đầu sóng)
      const inSwept = (u) => {
        const x = u.position.x - w.origin.x, z = u.position.z - w.origin.z;
        const along = x * w.dir.x + z * w.dir.z;
        const lat = Math.abs(x * w.dir.z - z * w.dir.x);
        const r = u.hitRadius ?? CHAMPION.hitRadius;
        return along >= -r && along <= front + r && lat <= this.waveHalfWidth(Math.max(0, along)) + r;
      };
      for (const u of this.foes(targets)) {
        if (w.hit.has(u) || !inSwept(u)) continue;
        w.hit.add(u);
        u.takeDamage(cfg.damage, 'skill', this);
        if (!u.isDead) u.applySlow?.(cfg.slow, cfg.slowDuration);
        this.spawnChime(u.position.clone(), 1.3, GOLD);
        if (vfx) vfx.spawnHitSparks(u.position.clone().setY(2.6));
      }
      for (const u of this.allyChampions()) {
        if (w.healed.has(u) || !inSwept(u)) continue;
        w.healed.add(u);
        this.healUnit(u, cfg.heal);
      }

      if (front >= cfg.range) {
        this.scene.remove(w.group);
        disposeTree(w.group);
        this.waves.splice(i, 1);
      }
    }
  }

  // ---------- X: HỘ THỂ KIM CHUNG - chuông vàng úp lên đồng đội ----------
  // Đồng đội (tướng phe mình) gần điểm ngắm nhất, trong tầm; không có thì bản thân
  pickWardTarget(aim) {
    const cfg = K.X;
    if (!aim) return this;
    let best = this;
    let bestD = horizontalDistance(this.position, aim) <= cfg.pickRadius ? horizontalDistance(this.position, aim) : Infinity;
    for (const u of this.allyChampions()) {
      if (u === this || u.isDead) continue;
      if (horizontalDistance(u.position, this.position) > cfg.range + (u.hitRadius ?? CHAMPION.hitRadius)) continue;
      const d = horizontalDistance(u.position, aim);
      if (d <= cfg.pickRadius && d < bestD) { bestD = d; best = u; }
    }
    return best;
  }

  castWard(aim, vfx, targets, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = K.X;
    const target = this.pickWardTarget(aim);
    if (target !== this) this.faceTowards(target.position);
    this.castPoseTimer = 0.2;
    this.ringTimer = 0.4;

    // Hiệu lực ngay khi tung (chuông rơi chỉ là hình): giáp + giải khống chế
    if (!this.isPuppet) {
      target.applyArmorBuff?.('bellWard', cfg.armor, cfg.duration);
      target.cleanseCC?.();
    }

    const bodyMat = solidMat(GOLD, 0.4);
    const rimMat = glowMat(GOLD_DEEP, 0.85);
    const bell = buildBell(bodyMat, rimMat);
    bell.scale.setScalar(2.6);
    const shine = new THREE.Mesh(bellGeo, glowMat(LIGHT, 0.18));
    shine.position.y = 0.62;
    shine.scale.setScalar(1.06);
    bell.add(shine);
    bell.position.set(target.position.x, 8, target.position.z);
    this.scene.add(bell);
    this.wards.push({ target, timer: cfg.duration, fall: 0, landed: false, bell, bodyMat, targets });

    soundFX.playPullWhoosh();
    camera?.addShake?.(0.06);
    return true;
  }

  updateWards(dt, vfx, targets, camera) {
    const cfg = K.X;
    const FALL = 0.18;
    for (let i = this.wards.length - 1; i >= 0; i--) {
      const w = this.wards[i];
      const t = w.target;
      w.timer -= dt;
      w.fall += dt;
      const k = Math.min(1, w.fall / FALL);
      const y = 8 * (1 - k * k);
      w.bell.position.set(t.position.x, t.position.y + y, t.position.z);
      w.bell.visible = !t.isDead && (!this.world || this.world.canSee(this.team, t));

      if (!w.landed && k >= 1) {
        w.landed = true;
        // Chuông chạm đất: đẩy lùi + sát thương kẻ địch sát cạnh người được úp chuông
        for (const u of this.foes(targets)) {
          const r = u.hitRadius ?? CHAMPION.hitRadius;
          if (horizontalDistance(u.position, t.position) > cfg.ringRadius + r) continue;
          u.takeDamage(cfg.ringDamage, 'skill', this);
          if (!u.isDead && u.knockback) {
            const dir = new THREE.Vector3(u.position.x - t.position.x, 0, u.position.z - t.position.z);
            if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
            u.knockback(dir.normalize(), cfg.knockback, 0);
          }
          if (!u.isDead) u.applySlow?.(cfg.ringSlow, cfg.ringSlowDuration);
        }
        this.spawnChime(t.position.clone(), cfg.ringRadius, GOLD);
        soundFX.playStunChime();
        soundFX.playEarthStomp();
        camera?.addShake?.(0.12);
      }

      // Chuông vàng mờ bọc quanh người, nhấp nháy nhẹ; sắp hết thì mờ dần
      const fade = Math.min(1, Math.max(0, w.timer / 0.35));
      w.bodyMat.opacity = (0.28 + 0.08 * Math.sin(this.animTime * 8)) * fade;
      w.bell.rotation.y += dt * 0.8;
      w.bell.traverse(o => { if (o.material && o.material !== w.bodyMat) o.material.opacity = Math.min(o.material.opacity, 0.85 * fade + 0.01); });

      if (w.timer <= 0 || (t.isDead && w.timer > 0.2)) {
        if (!t.isDead && w.timer <= 0) this.spawnMoteBurst(t.position.clone().setY(2.5), 10, GOLD);
        this.scene.remove(w.bell);
        disposeTree(w.bell);
        this.wards.splice(i, 1);
      }
    }
  }

  // ---------- C: THÁNH CA VẠN HƯỞNG - vùng thánh ca ----------
  castHymn(aim, vfx, targets, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = K.C;
    const center = this.clampAim(aim, cfg.range);
    this.faceTowards(center);
    this.castPoseTimer = 0.35;
    this.ringTimer = 0.6;

    const group = new THREE.Group();
    group.position.set(center.x, 0, center.z);
    const floor = flatMesh(circleGeo, glowMat(LIGHT, 0), 0.05);
    floor.scale.setScalar(cfg.radius);
    const edge = flatMesh(ringGeo, glowMat(GOLD, 0), 0.08);
    edge.scale.setScalar(cfg.radius);
    const inner = flatMesh(ringGeo, glowMat(GOLD_DEEP, 0), 0.07);
    inner.scale.setScalar(cfg.radius * 0.6);
    group.add(floor, edge, inner);
    // Vòng ký hiệu: 8 nốt nhạc xoay quanh mép
    const notes = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const n = new THREE.Mesh(noteGeo, solidMat(i % 2 ? GOLD : LIGHT, 0.9));
      n.scale.set(0.3, 0.45, 0.3);
      n.position.set(Math.sin(a) * cfg.radius * 0.85, 1.2, Math.cos(a) * cfg.radius * 0.85);
      notes.add(n);
    }
    group.add(notes);
    // Chuông lớn treo lơ lửng giữa vùng
    const bigBell = buildBell(solidMat(GOLD, 0.75), glowMat(GOLD_DEEP, 0.9));
    bigBell.scale.setScalar(1.6);
    bigBell.position.y = 5.5;
    group.add(bigBell);
    // Cột sáng từ chuông xuống đất
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(cfg.radius * 0.95, cfg.radius, 5, 32, 1, true), glowMat(GOLD, 0));
    beam.position.y = 2.5;
    group.add(beam);
    this.scene.add(group);
    this.hymns.push({ center, timer: 0, tickAcc: 0, group, floor, edge, inner, notes, bigBell, beam, moteCd: 0 });

    // Tiếng chuông mở màn: sát thương kẻ địch trong vùng
    for (const u of this.foes(targets)) {
      if (horizontalDistance(u.position, center) > cfg.radius + (u.hitRadius ?? CHAMPION.hitRadius)) continue;
      u.takeDamage(cfg.burstDamage, 'ult', this);
      if (vfx) vfx.spawnHitSparks(u.position.clone().setY(2.6));
    }
    this.spawnChime(center.clone(), cfg.radius, GOLD);
    soundFX.playStunChime();
    soundFX.playEarthStomp();
    camera?.addShake?.(0.2);
    return true;
  }

  updateHymns(dt, targets) {
    const cfg = K.C;
    for (let i = this.hymns.length - 1; i >= 0; i--) {
      const h = this.hymns[i];
      h.timer += dt;
      const appear = Math.min(1, h.timer / 0.3);
      const fade = Math.min(1, Math.max(0, (cfg.duration - h.timer) / 0.4));
      const v = appear * fade;
      h.floor.material.opacity = (0.12 + 0.04 * Math.sin(this.animTime * 4)) * v;
      h.edge.material.opacity = 0.85 * v;
      h.inner.material.opacity = 0.35 * v;
      h.beam.material.opacity = 0.07 * v;
      h.notes.rotation.y += dt * 0.9;
      for (const n of h.notes.children) n.material.opacity = 0.9 * v;
      h.bigBell.rotation.z = 0.25 * Math.sin(this.animTime * 5); // chuông đung đưa
      h.bigBell.traverse(o => { if (o.material) o.material.opacity = Math.min(0.9, 0.9 * v); });
      h.moteCd -= dt;
      if (h.moteCd <= 0 && fade > 0.2) {
        h.moteCd = 0.06;
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * cfg.radius;
        this.spawnMote(new THREE.Vector3(h.center.x + Math.sin(a) * r, 0.4, h.center.z + Math.cos(a) * r), Math.random() < 0.5 ? GOLD : HEAL, 0.12, 0.9, new THREE.Vector3(0, 4, 0));
      }

      if (h.timer - dt < cfg.duration) { // khung hình chạm mốc hết giờ vẫn tính (đủ nhịp cuối)
        const inside = (u) => horizontalDistance(u.position, h.center) <= cfg.radius + (u.hitRadius ?? CHAMPION.hitRadius);
        const allies = this.allyChampions().filter(inside);
        const foes = this.foes(targets).filter(inside);
        // Liên tục: phe mình +giáp, kẻ địch chậm (ra khỏi vùng là hết ngay)
        for (const u of allies) u.applyArmorBuff?.('bellHymn', cfg.armor, 0.2);
        for (const u of foes) u.applySlow?.(cfg.slow, 0.2);
        // Theo nhịp: hồi máu / sát thương
        h.tickAcc += dt;
        while (h.tickAcc >= cfg.tick) {
          h.tickAcc -= cfg.tick;
          for (const u of allies) this.healUnit(u, u.health.max * cfg.healPerTick, false);
          for (const u of foes) u.takeDamage(cfg.damagePerTick, 'skill', this);
          this.spawnChime(h.center.clone(), cfg.radius * 0.7, LIGHT, 0.25);
        }
      }
      if (h.timer >= cfg.duration) {
        this.scene.remove(h.group);
        disposeTree(h.group);
        this.hymns.splice(i, 1);
      }
    }
  }

  // ---------- HIỆU ỨNG ----------
  // Vòng sóng âm toả ra (tiếng chuông)
  spawnChime(pos, radius, color, life = 0.45) {
    const ring = flatMesh(ringGeo, glowMat(color, 0.9), 0.1);
    ring.position.x = pos.x;
    ring.position.z = pos.z;
    const ring2 = flatMesh(ringGeo, glowMat(LIGHT, 0.6), 0.11);
    ring2.position.x = pos.x;
    ring2.position.z = pos.z;
    this.scene.add(ring, ring2);
    this.addEffect(life, (k) => {
      ring.scale.setScalar(radius * (0.3 + 0.7 * Math.sqrt(k)));
      ring2.scale.setScalar(radius * (0.15 + 0.6 * k));
      ring.material.opacity = 0.9 * (1 - k);
      ring2.material.opacity = 0.6 * (1 - k);
    }, () => { for (const m of [ring, ring2]) { this.scene.remove(m); m.material.dispose(); } });
  }

  // Đốm sáng nhỏ: bay theo vel (không trọng lực) hoặc đứng yên rồi mờ dần
  spawnMote(pos, color, size, life, vel = null) {
    const d = new THREE.Mesh(noteGeo, solidMat(color, 0.9));
    d.scale.setScalar(size);
    d.position.copy(pos);
    this.scene.add(d);
    const v = vel ? vel.clone() : null;
    let last = 0;
    this.addEffect(life, (k) => {
      const step = (k - last) * life;
      last = k;
      if (v) d.position.addScaledVector(v, step);
      d.rotation.y += 6 * step;
      d.scale.setScalar(size * (1 - 0.5 * k));
      d.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(d); d.material.dispose(); });
  }

  spawnMoteBurst(pos, n, color) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.spawnMote(pos.clone(), i % 2 ? color : LIGHT, 0.14, 0.45, new THREE.Vector3(Math.sin(a) * 5, 2 + Math.random() * 3, Math.cos(a) * 5));
    }
  }

  // Hồi máu: vòng xanh lá dưới chân + đốm sáng bay lên
  spawnHealFx(pos) {
    const ring = flatMesh(ringGeo, glowMat(HEAL, 0.9), 0.1);
    ring.position.x = pos.x;
    ring.position.z = pos.z;
    this.scene.add(ring);
    this.addEffect(0.5, (k) => {
      ring.scale.setScalar(1.2 + 1.4 * k);
      ring.material.opacity = 0.9 * (1 - k);
    }, () => { this.scene.remove(ring); ring.material.dispose(); });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.spawnMote(new THREE.Vector3(pos.x + Math.sin(a) * 1.1, 0.8, pos.z + Math.cos(a) * 1.1), HEAL, 0.14, 0.6, new THREE.Vector3(0, 7, 0));
    }
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    this.updateAura(dt);
    this.updateShots(dt, vfx, targets);
    this.updateWaves(dt, vfx, targets);
    this.updateWards(dt, vfx, targets, camera);
    this.updateHymns(dt, targets);

    // Vòng hào quang dưới chân: nhịp nhẹ; vòng sáng trên đầu xoay
    if (this.auraRing) {
      const on = !this.isDead;
      this.auraRing.visible = this.auraDisc.visible = on;
      const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 2.5);
      this.auraRing.material.opacity = 0.22 + 0.12 * pulse;
      this.auraDisc.material.opacity = 0.03 + 0.02 * pulse;
      this.auraRing.rotation.z += dt * 0.3;
    }
    if (this.halo) {
      this.halo.position.y = 1.35 + 0.06 * Math.sin(this.animTime * 3);
    }
    if (this.ringTimer > 0) this.ringTimer = Math.max(0, this.ringTimer - dt);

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

  // ---------- TƯ THẾ: giơ chuông lên rung khi niệm chiêu / bắn ----------
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (this.castPoseTimer > 0) {
      const k = Math.min(1, 20 * dt);
      this.rightArm.rotation.x = THREE.MathUtils.lerp(this.rightArm.rotation.x, -2.6, k);
      this.leftArm.rotation.x = THREE.MathUtils.lerp(this.leftArm.rotation.x, -1.2, k);
    }
    if (this.handBell) this.handBell.rotation.z = this.ringTimer > 0 ? 0.5 * Math.sin(this.animTime * 40) : 0;
  }
}
