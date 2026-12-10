import { itemHit } from './economy.js';
import { makeBlobShadow } from './modelParts.js';
import * as THREE from 'three';
import { TOWER } from './skillConfig.js';
import { Vital } from './vitals.js';
import { horizontalDistance } from './world.js';
import { soundFX } from './audio.js';

const TEAM_COLORS = {
  blue: { crystal: 0x3fa9ff, emissive: 0x1a5cff, shot: 0x9fdcff },
  red: { crystal: 0xff4060, emissive: 0xc0102a, shot: 0xffa0b0 }
};

// ========================================================
// TRỤ PHA LÊ: khối pha lê lơ lửng bắn kẻ địch trong tầm
// Ưu tiên: tướng địch vừa đánh tướng phe mình > lính gần nhất > tướng
// Không bị khống chế; chiêu thức không gây sát thương lên trụ (chỉ đòn đánh thường & lính)
// ========================================================
export class CrystalTower {
  constructor(scene, team, position) {
    this.scene = scene;
    this.team = team;
    this.isStructure = true;
    this.hitRadius = TOWER.hitRadius;
    this.world = null;
    this.bushIndex = -1;
    this.revealTimer = 0;
    this.position = position.clone();

    this.health = new Vital({ max: TOWER.maxHp });
    this.isDead = false;
    this.target = null;
    this.cooldown = 0;
    this.time = Math.random() * 10;
    this.flash = 0;

    this.group = new THREE.Group();
    this.group.position.copy(this.position);
    this.scene.add(this.group);
    this.buildModel();
  }

  buildModel() {
    const C = TEAM_COLORS[this.team];
    this.group.add(makeBlobShadow(8, 0.38)); // bóng giả quanh chân trụ

    // Bệ đá
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x2a2f40, roughness: 0.6, metalness: 0.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.8, 1.2, 8), baseMat);
    base.position.y = 0.6;
    base.castShadow = true;
    base.receiveShadow = true;
    this.group.add(base);

    const trimMat = new THREE.MeshBasicMaterial({ color: C.crystal });
    const trim = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.15, 8), trimMat);
    trim.position.y = 1.15;
    this.group.add(trim);

    // Khối pha lê lơ lửng
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: C.crystal,
      emissive: C.emissive,
      emissiveIntensity: 0.9,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.92
    });
    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), this.crystalMat);
    this.crystal.scale.set(1, 1.7, 1);
    this.crystal.position.y = 5.0;
    this.crystal.castShadow = true;
    this.group.add(this.crystal);

    // Ánh sáng màu phe
    this.light = new THREE.PointLight(C.crystal, 2.5, 18, 2);
    this.light.position.y = 5;
    this.group.add(this.light);

    // Vòng tầm bắn (hiện khi tướng địch đến gần)
    this.rangeMat = new THREE.MeshBasicMaterial({
      color: 0xff3344,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.0,
      depthWrite: false
    });
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(TOWER.range - 0.25, TOWER.range, 64), this.rangeMat);
    this.rangeRing.rotation.x = -Math.PI / 2;
    this.rangeRing.position.y = 0.05;
    this.group.add(this.rangeRing);

    // Mảnh vỡ còn lại khi bị phá
    this.rubbleMat = new THREE.MeshStandardMaterial({ color: C.crystal, emissive: C.emissive, emissiveIntensity: 0.2, roughness: 0.4 });
    this.rubble = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(new THREE.TetrahedronGeometry(0.5 + Math.random() * 0.4), this.rubbleMat);
      const a = (i / 6) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 1.2, 1.4, Math.sin(a) * 1.2);
      shard.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.rubble.add(shard);
    }
    this.rubble.visible = false;
    this.group.add(this.rubble);
  }

  takeDamage(amount, kind = 'basic', source = null) {
    if (this.isDead || this.world?.puppet) return 0;
    [amount, kind] = itemHit(amount, kind, source, this); // trang bị của người đánh
    const actual = this.health.damage(amount);
    this.flash = 0.1;
    if (actual > 0) this.world?.notifyDamage(this, amount, kind, source); // hiển thị toàn bộ sát thương
    if (this.health.isEmpty) this.destroy(source);
    return actual;
  }

  destroy(killer) {
    this.isDead = true;
    this.target = null;
    this.crystal.visible = false;
    this.light.visible = false;
    this.rangeRing.visible = false;
    this.rubble.visible = true;
    soundFX.playGroundSlamImpact();
    this.world?.notifyDeath(this, killer);
  }

  // Máy khách (chơi qua mạng): máu & mục tiêu theo chủ phòng
  applyNetState(hp, target) {
    if (hp < this.health.current) { this.health.damage(this.health.current - hp); this.flash = 0.1; }
    else this.health.current = hp;
    this.target = target;
    if (hp <= 0 && !this.isDead) {
      this.isDead = true;
      this.crystal.visible = false;
      this.light.visible = false;
      this.rangeRing.visible = false;
      this.rubble.visible = true;
      soundFX.playGroundSlamImpact();
    }
  }

  inRange(u) {
    return horizontalDistance(this.position, u.position) - u.hitRadius <= TOWER.range;
  }

  isValidTarget(u, world) {
    return u && !u.isDead && u.team !== this.team && world.canSee(this.team, u) && this.inRange(u);
  }

  pickTarget(world) {
    const enemies = world.enemiesOf(this.team).filter(u => !u.isStructure && this.isValidTarget(u, world));
    // 1. Tướng địch đang tấn công tướng phe mình
    const aggressor = enemies.find(u => u.isChampion && u.aggroUntil > world.time);
    if (aggressor) return aggressor;
    // 2. Lính gần nhất
    let best = null;
    let bestD = Infinity;
    for (const u of enemies) {
      if (!u.isMinion) continue;
      const d = horizontalDistance(this.position, u.position);
      if (d < bestD) { bestD = d; best = u; }
    }
    if (best) return best;
    // 3. Tướng
    return enemies.find(u => u.isChampion) || null;
  }

  update(dt, world, projectiles, viewer = null) {
    this.time += dt;
    if (this.isDead) return;

    // Pha lê xoay & nhấp nhô
    this.crystal.rotation.y += dt * 0.8;
    this.crystal.position.y = 5.0 + Math.sin(this.time * 1.6) * 0.25;
    if (this.flash > 0) {
      this.flash -= dt;
      this.crystalMat.emissiveIntensity = 2.0;
    } else {
      this.crystalMat.emissiveIntensity = 0.9;
    }

    // Máy khách chơi qua mạng: mục tiêu & bắn do chủ phòng quyết định, ở đây chỉ vẽ
    if (world.puppet) {
      this.updateRangeRing(dt, viewer);
      return;
    }

    // Đổi mục tiêu: luôn chuyển sang tướng gây hấn; nếu không thì giữ mục tiêu cũ còn hợp lệ
    const fresh = this.pickTarget(world);
    if (fresh && fresh.isChampion && fresh.aggroUntil > world.time) {
      this.target = fresh;
    } else if (!this.isValidTarget(this.target, world)) {
      this.target = fresh;
    }

    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.target && this.cooldown <= 0) {
      const from = this.crystal.getWorldPosition(new THREE.Vector3());
      const dmg = this.target.isChampion ? TOWER.damageToChampion : TOWER.damageToMinion;
      projectiles.spawn({
        from, target: this.target, damage: dmg, kind: 'skill', source: this,
        speed: TOWER.projectileSpeed, color: TEAM_COLORS[this.team].shot, size: 0.45
      });
      this.cooldown = TOWER.interval;
    }
    this.updateRangeRing(dt, viewer);
  }

  // Vòng tầm bắn: hiện khi tướng địch (của người xem) lại gần, đỏ rực khi đang bị nhắm
  updateRangeRing(dt, viewer) {
    if (viewer && viewer.team !== this.team && !viewer.isDead) {
      const d = horizontalDistance(this.position, viewer.position);
      const near = d < TOWER.range + 6;
      const targeted = this.target === viewer;
      const goal = !near ? 0 : (targeted ? 0.95 : 0.45);
      this.rangeMat.opacity = THREE.MathUtils.lerp(this.rangeMat.opacity, goal, Math.min(1, 10 * dt));
      this.rangeMat.color.setHex(targeted ? 0xff2233 : 0xffaa33);
    } else {
      this.rangeMat.opacity = THREE.MathUtils.lerp(this.rangeMat.opacity, 0, Math.min(1, 10 * dt));
    }
  }
}
