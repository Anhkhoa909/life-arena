import * as THREE from 'three';
import { RobloxCharacter } from './character.js';
import { GOLEM_SKILLS, GOLEM_STATS, CHAMPION } from './skillConfig.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';
import { box, stdMat, addBoots } from './modelParts.js';
import { lineHazard } from './hazards.js';

// ========================================================
// TƯỚNG 4: THẠCH GIÁP HỘ VỆ (đỡ đòn, 4200 máu, chạy chậm)
//  Z - Cõng Chạy : tăng tốc chạy trốn; có đồng đội đứng gần thì cõng họ chạy cùng
//  X - Pháo Thạch: lăn 3 viên đá hình quạt, dừng lại thành tường đá chắn đường;
//                  trúng thì bấm X lần nữa = VẬT: túm kẻ địch phía trước quật ra sau lưng
//  C - Hoá Đá    : hoá đá MỌI đơn vị trong vùng (kể cả bản thân) 3 giây, vẫn nhận sát thương
// ========================================================

const GOLEM_PALETTES = {
  blue: { torso: 0x8a8f99, legs: 0x5a5e66, accent: 0x5fe3ff, accentEmissive: 0x0a5566, skin: 0x9aa0a8 },
  red: { torso: 0x958a82, legs: 0x5e544e, accent: 0xff6a3d, accentEmissive: 0x661c08, skin: 0xa39890 }
};

const STONE = 0x8d8a86;
const rockGeo = new THREE.DodecahedronGeometry(1, 0);
const ringGeo = new THREE.RingGeometry(0.94, 1, 64);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const puffGeo = new THREE.SphereGeometry(1, 10, 8);
const spikeGeo = new THREE.ConeGeometry(1, 1, 5);
const LAVA = 0xff9a3c;   // vân cam phát sáng (giống đèn trên người Bàn Thạch)
const DUST = 0xb8a890;

function glowMat(color, opacity) {
  return new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
  });
}

export class StoneGolem extends RobloxCharacter {
  constructor(scene, opts = {}) {
    const team = opts.team || 'blue';
    super(scene, {
      name: 'Bàn Thạch',
      ...opts,
      kit: GOLEM_SKILLS,
      stats: GOLEM_STATS,
      championId: 'golem',
      palette: GOLEM_PALETTES[team] || GOLEM_PALETTES.blue
    });
    this.hitRadius = 1.35;      // to con hơn tướng thường

    this.runTimer = 0;          // > 0: đang Cõng Chạy (tăng tốc)
    this.carried = null;        // đồng đội đang được cõng
    this.boulders = [];         // đá Pháo Thạch đang lăn
    this.slapTimer = 0;         // > 0: được VẬT (dùng lại X)
    this.shells = [];           // vỏ đá bọc các đơn vị bị hoá đá
    this.effects = [];
  }

  // ---------- MÔ HÌNH: người đá to con, tảng đá trên vai & lưng, vết nứt phát sáng ----------
  buildModel() {
    super.buildModel();
    const P = this.palette;
    this.root.scale.setScalar(1.2);

    const rockMat = new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.95, flatShading: true });
    const crackMat = new THREE.MeshStandardMaterial({ color: P.accent, emissive: P.accent, emissiveIntensity: 0.8 });
    this.materials.push(rockMat, crackMat);

    // Tảng đá trên hai vai
    for (const [shoulder, sx] of [[this.leftShoulder, -1], [this.rightShoulder, 1]]) {
      const r = new THREE.Mesh(rockGeo, rockMat);
      r.scale.set(0.85, 0.65, 0.85);
      r.position.set(sx * 0.15, 0.35, 0);
      r.castShadow = true;
      shoulder.add(r);
    }
    // Lưng đá (chỗ cõng đồng đội)
    const back = new THREE.Mesh(rockGeo, rockMat);
    back.scale.set(1.05, 0.95, 0.55);
    back.position.set(0, 0.15, -0.75);
    back.castShadow = true;
    this.torso.add(back);
    // Vết nứt phát sáng trên ngực & mắt
    for (const [x, y, w, h] of [[-0.35, 0.2, 0.12, 0.9], [0.3, -0.25, 0.7, 0.1], [0.15, 0.45, 0.1, 0.5]]) {
      const c = new THREE.Mesh(boxGeo, crackMat);
      c.scale.set(w, h, 0.05);
      c.position.set(x, y, 0.53);
      this.torso.add(c);
    }
    for (const x of [-0.28, 0.28]) {
      const eye = new THREE.Mesh(boxGeo, crackMat);
      eye.scale.set(0.22, 0.12, 0.05);
      eye.position.set(x, 0.1, 0.64);
      this.head.add(eye);
    }

    // Gờ mày đá nhô ra che mắt, hàm vuông, mảnh đá trên đỉnh đầu
    box(this.head, rockMat, 1.4, 0.24, 0.32, 0, 0.3, 0.55, true);
    box(this.head, rockMat, 1.05, 0.32, 0.22, 0, -0.42, 0.64);
    box(this.head, crackMat, 0.6, 0.06, 0.03, 0, -0.42, 0.76); // miệng nứt sáng
    for (const [x, z, s] of [[-0.3, 0.1, 0.35], [0.25, -0.2, 0.45], [0.05, 0.3, 0.28]]) {
      const r = new THREE.Mesh(rockGeo, rockMat);
      r.scale.setScalar(s);
      r.position.set(x, 0.7, z);
      this.head.add(r);
    }
    // Nắm đấm đá khổng lồ
    for (const arm of [this.leftArm, this.rightArm]) {
      const fist = new THREE.Mesh(rockGeo, rockMat);
      fist.scale.set(0.8, 0.7, 0.8);
      fist.position.y = -0.95;
      fist.castShadow = true;
      arm.add(fist);
      box(arm, crackMat, 1.04, 0.08, 1.04, 0, -0.35, 0); // vòng nứt cổ tay
    }
    // Đá ở đầu gối, chân đá to
    for (const knee of [this.leftKnee, this.rightKnee]) {
      const r = new THREE.Mesh(rockGeo, rockMat);
      r.scale.set(0.55, 0.45, 0.45);
      r.position.set(0, 0, 0.35);
      knee.add(r);
    }
    addBoots(this, rockMat);
    // Rêu xanh trên tảng đá vai và lưng
    const mossMat = stdMat(this, 0x5d8a3a, { roughness: 1 });
    for (const [sh, s] of [[this.leftShoulder, -1], [this.rightShoulder, 1]]) {
      const moss = new THREE.Mesh(rockGeo, mossMat);
      moss.scale.set(0.45, 0.14, 0.38);
      moss.position.set(s * 0.25, 0.78, -0.15);
      moss.rotation.y = s * 0.6;
      sh.add(moss);
    }
    const backMoss = new THREE.Mesh(rockGeo, mossMat);
    backMoss.scale.set(0.6, 0.16, 0.3);
    backMoss.position.set(-0.2, 0.95, -0.8);
    this.torso.add(backMoss);
  }

  // ---------- TRẠNG THÁI ----------
  get moveSpeedMultiplier() {
    return this.runTimer > 0 ? 1 + GOLEM_SKILLS.Z.speedBonus : 1;
  }

  // VẬT: lần dùng lại X không tính hồi chiêu & năng lượng
  getCooldown(key) {
    if (key === 'X' && this.slapTimer > 0) return 0;
    return super.getCooldown(key);
  }

  hasManaFor(key) {
    if (key === 'X' && this.slapTimer > 0) return true;
    return super.hasManaFor(key);
  }

  die(killer = null) {
    super.die(killer);
    this.dropCarried();
    this.runTimer = 0;
    this.slapTimer = 0;
  }

  respawn() {
    super.respawn();
    this.runTimer = 0;
    this.slapTimer = 0;
  }

  forwardTo(aim) {
    const dir = aim ? new THREE.Vector3(aim.x - this.position.x, 0, aim.z - this.position.z) : new THREE.Vector3();
    if (dir.lengthSq() < 0.01) dir.set(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    return dir.normalize();
  }

  castSkill(key, aimPoint, vfx, targets, camera) {
    if (key === 'Z') return this.castRun(vfx, camera);
    if (key === 'X') return this.slapTimer > 0 ? this.castSlap(aimPoint, vfx, targets, camera) : this.castBoulders(aimPoint, vfx, camera);
    if (key === 'C') return this.castPetrify(vfx, targets, camera);
    return false;
  }

  castSkillZ(aim, vfx, targets, camera) { return this.castSkill('Z', aim, vfx, targets, camera); }
  castSkillX(aim, vfx, targets, camera) { return this.castSkill('X', aim, vfx, targets, camera); }
  castSkillC(vfx, targets, camera) { return this.castSkill('C', null, vfx, targets, camera); }

  // ---------- Z: CÕNG CHẠY ----------
  castRun(vfx, camera) {
    if (!this.beginCast('Z')) return false;
    const cfg = GOLEM_SKILLS.Z;
    this.runTimer = cfg.duration;

    // Cõng tướng gần nhất: ưu tiên đồng đội, không có thì BẮT CÓC luôn tướng địch 😂
    if (this.world && !this.carried) {
      const pick = (list) => {
        let best = null;
        let bestD = cfg.carryRange;
        for (const u of list) {
          // Cõng được tướng, và hình nhân tập ở sảnh (để tập combo)
          if (u === this || !(u.isChampion || u.isDummy) || u.isDead || u.carriedBy) continue;
          if (u.team !== this.team && u.isUnstoppable) continue; // Bạo Quân trong Thánh Vực: miễn
          const d = horizontalDistance(u.position, this.position);
          if (d <= bestD) { bestD = d; best = u; }
        }
        return best;
      };
      const target = pick(this.world.alliesOf(this.team)) || pick(this.world.enemiesOf(this.team));
      if (target) {
        this.carried = target;
        target.carriedBy = this;
        target.interruptLeap?.();
        target.cancelActions?.();
        if (target.team !== this.team) {
          soundFX.playFierceRoar();
          this.markForTower(target, cfg.duration);
        }
      }
    }

    this.spawnRing(this.position.clone(), 3.5, 0.35, 0xd8c9b0);
    vfx?.spawnDustRing?.(this.position, 3.5, DUST, 0.5);
    vfx?.spawnRocks?.(this.position, 6, { speedMin: 2, speedMax: 6, upMin: 4, upMax: 8, sizeMin: 0.15, sizeMax: 0.35, life: 0.6 });
    soundFX.playDash();
    soundFX.playEarthStomp();
    camera?.addShake?.(0.15);
    return true;
  }

  updateCarry() {
    const a = this.carried;
    if (!a) return;
    if (a.isDead || this.isDead || this.runTimer <= 0) { this.dropCarried(); return; }
    // Ngồi trên lưng: phía sau, trên cao
    const fwd = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
    a.position.set(this.position.x - fwd.x * 0.9, 3.0, this.position.z - fwd.z * 0.9);
    a.facingAngle = a.currentYaw = this.facingAngle;
    a.group.position.copy(a.position);
    if (a.team !== this.team) this.markForTower(a, 0.5); // con tin trên lưng: trụ & lính phe mình nã liên tục
  }

  // Kẻ địch bị bắt cóc / hoá đá -> trụ & lính phe Hộ Vệ ưu tiên đánh nó
  // (dùng chung cơ chế "gây hấn" aggroUntil mà trụ và lính đã đọc sẵn)
  markForTower(u, seconds) {
    if (!this.world || !u.isChampion) return;
    u.aggroUntil = Math.max(u.aggroUntil ?? 0, this.world.time + seconds);
  }

  dropCarried() {
    const a = this.carried;
    if (!a) return;
    this.carried = null;
    a.carriedBy = null;
    // Đồng đội: thả xuống cạnh bên. Kẻ địch: quăng xuống đất ngay trước mặt
    const enemy = a.team !== this.team;
    const off = enemy
      ? new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle)).multiplyScalar(2.6)
      : new THREE.Vector3(Math.cos(this.facingAngle), 0, -Math.sin(this.facingAngle)).multiplyScalar(2.4);
    a.position.set(this.position.x + off.x, 0, this.position.z + off.z);
    this.world?.clampToBounds(a.position, a.hitRadius ?? 1);
    a.velocity?.set(0, 0, 0); // hình nhân có vận tốc riêng: xoá để không văng đi
    a.group?.position.copy(a.position);
    if (enemy) this.spawnRing(a.position.clone(), 2.5, 0.3, 0xd8c9b0);
  }

  // ---------- X: PHÁO THẠCH ----------
  castBoulders(aim, vfx, camera) {
    if (!this.beginCast('X')) return false;
    const cfg = GOLEM_SKILLS.X;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.25;

    const base = Math.atan2(dir.x, dir.z);
    // Dùng chung cho cả 3 viên: mỗi mục tiêu chỉ trúng tối đa 1 lần
    // (3 viên để phủ rộng & dựng tường, không phải để dồn sát thương khi đứng sát)
    const hitOut = new Set();
    for (const off of [-cfg.spread, 0, cfg.spread]) {
      const a = base + off;
      const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const holder = new THREE.Group();
      holder.position.copy(this.position).addScaledVector(d, 1.6).setY(cfg.hitRadius);
      holder.rotation.y = a;
      const rock = new THREE.Mesh(rockGeo, new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.9, flatShading: true }));
      rock.scale.setScalar(cfg.hitRadius);
      rock.castShadow = true;
      // Vân cam phát sáng trên mặt đá (xoay theo đá khi lăn)
      for (let v = 0; v < 4; v++) {
        const vein = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ color: LAVA }));
        const a2 = (v / 4) * Math.PI * 2;
        vein.scale.set(0.08, 0.9, 0.08);
        vein.position.set(Math.sin(a2) * 0.86, 0, Math.cos(a2) * 0.86);
        vein.rotation.set(0.4 * v, a2, 0.7);
        rock.add(vein);
      }
      holder.add(rock);
      this.scene.add(holder);
      this.boulders.push({ holder, rock, dir: d, traveled: 0, phase: 'roll', hitOut, wall: null, wallTimer: 0 });
    }

    soundFX.playEarthStomp();
    camera?.addShake?.(0.2);
    return true;
  }

  updateBoulder(b, i, dt, vfx, targets) {
    const cfg = GOLEM_SKILLS.X;

    // Đã thành tảng đá chắn đường: đứng yên tới hết giờ, cuối cùng lún xuống đất rồi biến mất
    if (b.phase === 'wall') {
      b.wallTimer -= dt;
      if (b.wallTimer < 0.4) b.holder.position.y = cfg.wallRadius * (Math.max(0, b.wallTimer) / 0.4 * 1.3 - 0.3);
      if (b.wallTimer <= 0) this.removeBoulder(i);
      return;
    }

    const step = cfg.speed * dt;
    b.holder.position.addScaledVector(b.dir, step);
    b.traveled += step;
    b.rock.rotation.x += step / cfg.hitRadius; // lăn
    b.dustCd = (b.dustCd ?? 0) - dt;
    if (b.dustCd <= 0) {
      b.dustCd = 0.05;
      this.spawnPuff(b.holder.position.clone().addScaledVector(b.dir, -cfg.hitRadius).setY(0.4), 0.5, 0.35);
    }

    // Trúng kẻ địch: sát thương (mỗi mục tiêu 1 lần dù 3 viên), đá lăn xuyên qua
    for (const t of this.getSkillTargets(targets)) {
      if (b.hitOut.has(t)) continue;
      if (this.world && !this.world.canSee(this.team, t)) continue;
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      if (horizontalDistance(b.holder.position, t.position) > cfg.hitRadius + r) continue;
      b.hitOut.add(t);
      t.takeDamage(cfg.damage, 'skill', this);
      soundFX.playHitImpact(false);
      if (vfx) vfx.spawnHitSparks(b.holder.position.clone());
      vfx?.spawnRocks?.(t.position, 5, { speedMin: 2, speedMax: 6, upMin: 4, upMax: 8, sizeMin: 0.15, sizeMax: 0.3, life: 0.55 });
      if (!this.isDead) this.slapTimer = cfg.slapWindow; // trúng -> được VẬT
    }

    // Hết đà hoặc chạm mép bản đồ -> dựng thành tường đá
    const p = b.holder.position;
    const edge = this.world && (Math.abs(p.x) > this.world.halfWidthAt(p.z) - cfg.wallRadius ||
      Math.abs(p.z) > this.world.bounds.halfLength - cfg.wallRadius);
    if (edge || b.traveled >= cfg.range) this.settleBoulder(b, vfx);
  }

  // Viên đá dừng lại, phình to thành vật cản chặn đường (cả 2 phe) trong wallDuration giây
  settleBoulder(b, vfx = null) {
    const cfg = GOLEM_SKILLS.X;
    b.phase = 'wall';
    b.wallTimer = cfg.wallDuration;
    this.world?.clampToBounds(b.holder.position, cfg.wallRadius);
    b.holder.position.y = cfg.wallRadius;
    b.rock.scale.setScalar(cfg.wallRadius);
    b.wall = { x: b.holder.position.x, z: b.holder.position.z, radius: cfg.wallRadius };
    this.world?.obstacles.push(b.wall);
    this.spawnRing(b.holder.position.clone(), cfg.wallRadius + 0.8, 0.3, 0xd8c9b0);
    // Tảng đá cắm xuống đất: nứt, bụi, đá vụn
    const at = b.holder.position.clone().setY(0);
    vfx?.spawnCracks?.(at, cfg.wallRadius * 2.2, LAVA, 7, 0.9);
    vfx?.spawnDustRing?.(at, cfg.wallRadius * 2, DUST, 0.6);
    vfx?.spawnRocks?.(at, 6, { speedMin: 2, speedMax: 6, upMin: 4, upMax: 9, sizeMin: 0.15, sizeMax: 0.35, life: 0.6 });
  }

  // Chiêu né được: các viên đá Pháo Thạch đang lăn (đá đã dừng là tường, không phải đòn đánh)
  dodgeHazards() {
    const cfg = GOLEM_SKILLS.X;
    return this.boulders.filter(b => b.phase === 'roll').map(b =>
      // ref = cả loạt 3 viên (hitOut dùng chung): bot quyết định né cả loạt hoặc không
      lineHazard(b.hitOut, b.holder.position, b.dir, cfg.range - b.traveled, cfg.hitRadius, cfg.speed));
  }

  removeBoulder(i) {
    const b = this.boulders[i];
    if (b.wall && this.world) {
      const k = this.world.obstacles.indexOf(b.wall);
      if (k >= 0) this.world.obstacles.splice(k, 1);
    }
    this.scene.remove(b.holder);
    b.rock.material.dispose();
    this.boulders.splice(i, 1);
  }

  // ---------- X lần 2: VẬT ----------
  // Túm 1 kẻ địch phía trước (ưu tiên tướng, rồi tới gần nhất) quật qua đầu ra sau lưng Hộ Vệ,
  // choáng ngắn khi tiếp đất. Hộ Vệ không bị trói -> quay lại đấm tiếp được ngay.
  castSlap(aim, vfx, targets, camera) {
    if (!this.canCast('X')) return false;
    const cfg = GOLEM_SKILLS.X;
    this.slapTimer = 0;
    const dir = this.forwardTo(aim);
    this.faceTowards(this.position.clone().add(dir));
    this.castPoseTimer = 0.3;
    const side = new THREE.Vector3(-dir.z, 0, dir.x);

    let grab = null;
    let best = Infinity;
    for (const t of this.getSkillTargets(targets)) {
      const to = new THREE.Vector3(t.position.x - this.position.x, 0, t.position.z - this.position.z);
      const r = t.hitRadius ?? CHAMPION.hitRadius;
      const d = to.length();
      if (d - r > cfg.slapRange) continue;
      if (d > 0.01 && Math.acos(THREE.MathUtils.clamp(dir.dot(to.normalize()), -1, 1)) > cfg.slapAngle) continue;
      const score = d - (t.isChampion ? 100 : 0);
      if (score < best) { best = score; grab = t; }
    }
    if (grab) {
      grab.takeDamage(cfg.slapDamage, 'skill', this);
      if (vfx) vfx.spawnHitSparks(grab.position.clone().setY(2.5));
      if (!grab.isDead) {
        const dest = this.position.clone().addScaledVector(dir, -cfg.throwDistance).setY(0);
        this.world?.clampToBounds(dest, grab.hitRadius ?? CHAMPION.hitRadius);
        // Bay qua đầu (bị kéo = bị khống chế) rồi choáng thêm throwStun sau khi tiếp đất
        grab.pullTowards?.(dest, cfg.throwTime, cfg.throwTime + cfg.throwStun, vfx);
        const target = grab;
        this.addEffect(cfg.throwTime, () => {}, () => {
          const at = target.position.clone().setY(0);
          this.spawnRing(at, 2.6, 0.3, 0xd8c9b0);
          vfx?.spawnCracks?.(at, 3, LAVA, 6, 0.7);
          vfx?.spawnDustRing?.(at, 2.6, DUST, 0.5);
        });
      }
    }

    this.spawnSwipe(dir, side);
    soundFX.playPunchWhoosh(3);
    soundFX.playHitImpact(true);
    camera?.addShake?.(0.35);
    return true;
  }

  // Vệt gạt hình quạt lớn màu đất
  spawnSwipe(dir, side) {
    const cfg = GOLEM_SKILLS.X;
    const group = new THREE.Group();
    group.position.set(this.position.x, 2.2, this.position.z);
    group.rotation.y = Math.atan2(dir.x, dir.z);
    const geo = new THREE.RingGeometry(1.5, cfg.slapRange, 40, 1, -Math.PI / 2 - cfg.slapAngle, cfg.slapAngle * 2);
    const arc = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xd8b98a, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
    arc.rotation.x = -Math.PI / 2;
    group.add(arc);
    this.scene.add(group);
    this.addEffect(0.3, (k) => {
      arc.material.opacity = 0.7 * (1 - k);
      group.rotation.y += 0.04; // quét ngang
    }, () => {
      this.scene.remove(group);
      geo.dispose();
      arc.material.dispose();
    });
  }

  // ---------- C: HOÁ ĐÁ ----------
  castPetrify(vfx, targets, camera) {
    if (!this.beginCast('C')) return false;
    const cfg = GOLEM_SKILLS.C;
    const center = this.position.clone().setY(0);
    // Đang cõng ai thì quăng xuống trước rồi hoá đá cả hai (combo bắt cóc vào trụ)
    this.dropCarried();
    this.runTimer = 0;

    // Mọi đơn vị trong vùng (cả 2 phe, trừ công trình), kể cả bản thân
    const units = this.world
      ? this.world.units.filter(u => !u.isDead && !u.isStructure)
      : [this, ...this.getSkillTargets(targets)];
    for (const u of units) {
      const r = u.hitRadius ?? CHAMPION.hitRadius;
      if (u !== this && horizontalDistance(u.position, center) > cfg.radius + r) continue;
      if (u.team !== this.team) u.takeDamage(cfg.damage, 'ult', this);
      if (u.isDead) continue;
      u.applyStun?.(cfg.duration, vfx);
      // Máy khách (chơi qua mạng) không tự nhận choáng -> bọc đá theo luật: ai không miễn khống chế thì bị
      const stoned = this.world?.puppet ? !u.isUnstoppable : (u.isControlled || u.isStunned || u.status?.isStunned);
      if (stoned) {
        this.encase(u, cfg.duration);
        if (u.team !== this.team) this.markForTower(u, cfg.duration); // tượng đá giữa trụ: bắn thoải mái
      }
    }

    // Sóng hoá đá loang ra mặt đất
    this.spawnRing(center, cfg.radius, 0.5, 0xc9c3b8);
    vfx?.spawnCracks?.(center, cfg.radius, 0xe8e0d0, 14, 1.2);
    vfx?.spawnDustRing?.(center, cfg.radius, 0xc0b8a8, 0.8);
    this.spawnStoneRing(center, cfg.radius, cfg.duration);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(cfg.radius, 64), new THREE.MeshBasicMaterial({ color: 0x9c968c, transparent: true, opacity: 0.45, depthWrite: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(center.x, 0.05, center.z);
    this.scene.add(disc);
    this.addEffect(cfg.duration, (k) => {
      disc.material.opacity = 0.45 * (1 - k * k);
    }, () => {
      this.scene.remove(disc);
      disc.geometry.dispose();
      disc.material.dispose();
    });

    soundFX.playGroundSlamImpact();
    soundFX.playEarthStomp();
    camera?.addShake?.(0.6);
    return true;
  }

  // Bọc đơn vị trong vỏ đá xám, bám theo đơn vị tới khi hết hoá đá
  encase(u, duration) {
    const r = u.hitRadius ?? CHAMPION.hitRadius;
    const big = u === this ? 1.2 : 1;
    const shell = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({
      color: 0xa29d94, roughness: 1, flatShading: true, transparent: true, opacity: 0.88
    }));
    shell.scale.set(r * 2.3 * big, (u.isMinion ? 3.8 : 5.6) * big, r * 1.7 * big);
    shell.castShadow = true;
    this.scene.add(shell);
    this.shells.push({ unit: u, shell, timer: duration });
  }

  updateShells(dt) {
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.timer -= dt;
      const u = s.unit;
      // Máy khách: không có trạng thái choáng thật -> vỏ đá tan theo thời gian
      const stunned = this.world?.puppet ? true : (u.isControlled || u.isStunned || u.status?.isStunned);
      const done = s.timer <= 0 || u.isDead || !stunned;
      if (done) {
        // Vỏ đá vỡ vụn
        if (!u.isDead) this.lastVfx?.spawnRocks?.(u.position, 8, { speedMin: 2, speedMax: 6, upMin: 3, upMax: 8, sizeMin: 0.2, sizeMax: 0.45, life: 0.7, colors: [0xa29d94, 0x8d8a86, 0xc0b8a8] });
        this.scene.remove(s.shell);
        s.shell.material.dispose();
        this.shells.splice(i, 1);
        continue;
      }
      s.shell.position.set(u.position.x, u.position.y + s.shell.scale.y / 2, u.position.z);
      s.shell.rotation.y = u.currentYaw ?? 0;
      if (s.timer < 0.4) s.shell.material.opacity = 0.88 * (s.timer / 0.4); // nứt vỡ dần
    }
  }

  // ---------- HIỆU ỨNG ----------
  addEffect(duration, tick, dispose) {
    this.effects.push({ timer: 0, duration, tick, dispose });
  }

  // Bụi tung (1 cục, nhẹ) - dưới chân khi chạy, sau đá lăn
  spawnPuff(pos, size = 0.6, duration = 0.4) {
    const m = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: DUST, transparent: true, opacity: 0.45, depthWrite: false }));
    m.position.copy(pos);
    m.scale.setScalar(size);
    this.scene.add(m);
    this.addEffect(duration, (k) => {
      m.scale.setScalar(size * (1 + 1.2 * k));
      m.position.y += 0.02;
      m.material.opacity = 0.45 * (1 - k);
    }, () => { this.scene.remove(m); m.material.dispose(); });
  }

  // Vòng gai đá trồi lên quanh mép vùng hoá đá, đứng tới hết hoá đá rồi lún xuống
  spawnStoneRing(center, radius, duration) {
    const g = new THREE.Group();
    g.position.set(center.x, 0, center.z);
    const n = 18;
    const spikes = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
      const h = 1.6 + Math.random() * 1.4;
      const sp = new THREE.Mesh(spikeGeo, new THREE.MeshStandardMaterial({ color: i % 3 ? 0x9c968c : 0x7d786f, roughness: 1, flatShading: true }));
      sp.scale.set(0.6, h, 0.6);
      sp.position.set(Math.sin(a) * radius, -h, Math.cos(a) * radius);
      sp.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * 3, (Math.random() - 0.5) * 0.3);
      sp.userData.h = h;
      g.add(sp);
      spikes.push(sp);
    }
    this.scene.add(g);
    this.addEffect(duration, (k) => {
      const up = Math.min(1, k * duration * 8);          // trồi lên trong ~0.12s
      const down = k > 0.85 ? (k - 0.85) / 0.15 : 0;     // cuối thì lún
      for (const sp of spikes) sp.position.y = sp.userData.h * (0.5 * up - 1 * (1 - up) - down);
    }, () => { this.scene.remove(g); g.traverse(o => o.material?.dispose()); });
  }

  spawnRing(pos, radius, duration, color) {
    const ring = new THREE.Mesh(ringGeo, glowMat(color, 0.9));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(pos.x, 0.08, pos.z);
    this.scene.add(ring);
    this.addEffect(duration, (k) => {
      ring.scale.setScalar(0.5 + radius * Math.sqrt(k));
      ring.material.opacity = 0.9 * (1 - k);
    }, () => {
      this.scene.remove(ring);
      ring.material.dispose();
    });
  }

  // ---------- ANIMATION: chạy cõng thì cúi người lao tới ----------
  updateAnimations(dt) {
    super.updateAnimations(dt);
    if (this.runTimer > 0 && this.isMoving && !this.isPunching) {
      this.torso.rotation.x = THREE.MathUtils.lerp(this.torso.rotation.x, 0.45, Math.min(1, 12 * dt));
    }
  }

  // ---------- CẬP NHẬT MỖI KHUNG HÌNH ----------
  updateSkills(dt, vfx, targets, camera) {
    if (vfx) this.lastVfx = vfx;
    if (this.runTimer > 0) {
      this.runTimer = Math.max(0, this.runTimer - dt);
      if (vfx && this.isMoving && Math.random() < 0.25) vfx.spawnDashGhost(this.root);
      this.runDustCd = (this.runDustCd ?? 0) - dt;
      if (this.isMoving && this.runDustCd <= 0) {
        this.runDustCd = 0.07;
        const back = new THREE.Vector3(-Math.sin(this.facingAngle), 0, -Math.cos(this.facingAngle));
        this.spawnPuff(this.position.clone().addScaledVector(back, 1.2).setY(0.4), 0.55, 0.4);
      }
    }
    if (this.slapTimer > 0) this.slapTimer = Math.max(0, this.slapTimer - dt);
    this.updateCarry();

    for (let i = this.boulders.length - 1; i >= 0; i--) this.updateBoulder(this.boulders[i], i, dt, vfx, targets);
    this.updateShells(dt);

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
