import { itemHit } from './economy.js';
import * as THREE from 'three';
import { MINION, MAP } from './skillConfig.js';
import { Vital } from './vitals.js';
import { UnitStatus } from './status.js';
import { horizontalDistance } from './world.js';
import { markEdges, makeBlobShadow } from './modelParts.js';

const TEAM_COLORS = {
  blue: { body: 0x2f6bff, trim: 0x8fd3ff, glow: 0x66ccff },
  red: { body: 0xd8323c, trim: 0xffa0a0, glow: 0xff6655 }
};

// ========================================================
// LÍNH: đi theo đường, gặp địch thì đánh
// Ưu tiên mục tiêu: tướng địch vừa đánh tướng phe mình > lính > trụ > tướng
// ========================================================
export class Minion {
  constructor(scene, team, type, spawnPos) {
    this.scene = scene;
    this.team = team;
    this.type = type; // 'melee' | 'ranged'
    this.cfg = MINION[type];
    this.isMinion = true;
    this.hitRadius = this.cfg.hitRadius;
    this.world = null;
    this.bushIndex = -1;
    this.revealTimer = 0;

    this.position = spawnPos.clone();
    this.laneDir = team === 'blue' ? -1 : 1; // phe Xanh đi về -Z

    this.health = new Vital({ max: this.cfg.maxHp });
    this.status = new UnitStatus(this, { starHeight: 3.2 });

    this.isDead = false;
    this.removed = false;
    this.deathTimer = 0;

    this.target = null;
    this.retargetTimer = 0;
    this.attackCooldown = 0.3;
    this.lungeTimer = 0;
    this.hitFlash = 0;
    this.walkCycle = Math.random() * 10;
    this.facingAngle = team === 'blue' ? Math.PI : 0;

    this.materials = [];
    this.opacity = 1;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.buildModel();
    this.group.position.copy(this.position);
  }

  buildModel() {
    const C = TEAM_COLORS[this.team];
    const bodyMat = new THREE.MeshStandardMaterial({ color: C.body, roughness: 0.5 });
    const trimMat = new THREE.MeshStandardMaterial({ color: C.trim, roughness: 0.4 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1d26, roughness: 0.7 });
    this.flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.bodyMat = bodyMat;
    this.materials = [bodyMat, trimMat, darkMat];

    this.root = new THREE.Group();
    this.group.add(this.root);

    const big = this.type === 'melee';
    const bodyW = big ? 1.3 : 1.05;
    this.group.add(makeBlobShadow(big ? 2.4 : 2.0, 0.4)); // bóng giả dưới chân

    this.body = new THREE.Mesh(markEdges(new THREE.BoxGeometry(bodyW, 1.2, 0.8)), bodyMat);
    this.body.position.y = 1.5;
    this.body.castShadow = true;
    this.root.add(this.body);

    const head = new THREE.Mesh(markEdges(new THREE.BoxGeometry(0.8, 0.75, 0.75)), trimMat);
    head.position.y = 2.5;
    head.castShadow = true;
    this.root.add(head);

    this.legL = new THREE.Mesh(markEdges(new THREE.BoxGeometry(0.42, 0.9, 0.45)), darkMat);
    this.legL.position.set(-0.3, 0.45, 0);
    this.root.add(this.legL);
    this.legR = this.legL.clone();
    this.legR.position.x = 0.3;
    this.root.add(this.legR);

    // Vũ khí: kiếm (cận chiến) hoặc gậy phép có quả cầu sáng (đánh xa)
    this.arm = new THREE.Group();
    this.arm.position.set(bodyW / 2 + 0.25, 1.9, 0);
    this.root.add(this.arm);
    if (big) {
      const blade = new THREE.Mesh(markEdges(new THREE.BoxGeometry(0.16, 0.16, 1.6)), trimMat);
      blade.position.set(0, -0.3, 0.7);
      this.arm.add(blade);
    } else {
      const staff = new THREE.Mesh(markEdges(new THREE.BoxGeometry(0.12, 1.6, 0.12)), darkMat);
      staff.position.set(0, -0.2, 0.2);
      this.arm.add(staff);
      const orbMat = new THREE.MeshBasicMaterial({ color: C.glow });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), orbMat);
      orb.position.set(0, 0.65, 0.2);
      this.arm.add(orb);
      this.materials.push(orbMat);
    }
  }

  setOpacity(alpha) {
    if (Math.abs(alpha - this.opacity) < 0.01) return;
    this.opacity = alpha;
    for (const m of this.materials) {
      m.transparent = alpha < 1;
      m.opacity = alpha;
      m.depthWrite = alpha >= 1;
      m.needsUpdate = true;
    }
  }

  // ---------- NHẬN SÁT THƯƠNG / KHỐNG CHẾ ----------
  takeDamage(amount, kind = 'basic', source = null) {
    if (this.isDead || this.world?.puppet) return 0; // máy khách chơi qua mạng: chủ phòng tính
    [amount, kind] = itemHit(amount, kind, source, this); // trang bị của người đánh
    const actual = this.health.damage(amount);
    this.hitFlash = 0.12;
    this.body.material = this.flashMat;
    if (actual > 0) this.world?.notifyDamage(this, amount, kind, source); // hiển thị toàn bộ sát thương
    if (this.health.isEmpty) this.die(source);
    return actual;
  }

  get canBeControlled() { return !this.isDead && !this.world?.puppet; }
  knockback(dir, force, up = 0) { if (this.canBeControlled) this.status.knockback(dir, force, up); }
  pullTowards(pos, dur, stun, vfx) { if (this.canBeControlled) this.status.pullTowards(pos, dur, stun, vfx); }
  knockup(vel, stun, vfx) { if (this.canBeControlled) this.status.knockup(vel, stun, vfx); }
  applyStun(d, vfx) { if (this.canBeControlled) this.status.applyStun(d, vfx); }

  // ---------- MÁY KHÁCH (chơi qua mạng): vẽ theo trạng thái chủ phòng gửi ----------
  // s: { x, z, f, hp, moving, lunge, dead }
  applyNetState(s) {
    this.netTarget = s;
    if (s.hp < this.health.current) {
      this.health.damage(this.health.current - s.hp);
      this.hitFlash = 0.12;
      this.body.material = this.flashMat;
    } else this.health.current = s.hp;
    if (s.lunge) this.lungeTimer = 0.25;
    if (s.dead && !this.isDead) { this.isDead = true; this.deathTimer = 1.0; }
  }

  puppetUpdate(dt, vfx = null) {
    const s = this.netTarget;
    // Sao choáng theo chủ phòng
    const stunned = !!s?.stun && !this.isDead;
    if (stunned && !this.netStunFx && vfx) {
      this.netStunFx = vfx.spawnStunStarsEffect(this.group);
      this.netStunFx.group.position.y = this.status.starHeight;
    }
    if (this.netStunFx) {
      if (!stunned) { this.netStunFx.destroy(); this.netStunFx = null; }
      else this.netStunFx.update(dt);
    }
    if (this.isDead) {
      this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, -Math.PI / 2, 10 * dt);
      this.group.position.y -= dt * 1.2;
      return;
    }
    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      if (this.hitFlash <= 0) this.body.material = this.bodyMat;
    }
    if (this.lungeTimer > 0) this.lungeTimer -= dt;
    this.health.update(dt);
    if (s) {
      const k = Math.min(1, dt * 12);
      this.position.x += (s.x - this.position.x) * k;
      this.position.z += (s.z - this.position.z) * k;
      this.position.y += ((s.y || 0) - this.position.y) * k; // bị hất tung
      this.facingAngle = s.f;
    }
    const moving = !!s?.moving;
    if (moving) this.walkCycle += dt * 10;
    const swing = moving ? Math.sin(this.walkCycle) * 0.5 : 0;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    const lunge = this.lungeTimer > 0 ? Math.sin((this.lungeTimer / 0.25) * Math.PI) : 0;
    this.arm.rotation.x = -lunge * 1.4;
    let diff = this.facingAngle - this.root.rotation.y;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, 12 * dt);
    this.group.position.copy(this.position);
  }

  die(killer) {
    this.isDead = true;
    this.deathTimer = 1.0;
    this.status.clear();
    this.target = null;
    this.world?.notifyDeath(this, killer);
  }

  // ---------- CHỌN MỤC TIÊU ----------
  isValidTarget(t, world) {
    if (!t || t.isDead || t.team === this.team) return false;
    if (!world.canSee(this.team, t)) return false;
    return horizontalDistance(this.position, t.position) - t.hitRadius <= MINION.aggroRange + 3;
  }

  pickTarget(world) {
    const enemies = world.enemiesOf(this.team).filter(u => world.canSee(this.team, u));
    let best = null;
    let bestScore = Infinity;
    for (const e of enemies) {
      const d = horizontalDistance(this.position, e.position) - e.hitRadius;
      if (d > MINION.aggroRange) continue;
      // Điểm ưu tiên: càng nhỏ càng được chọn
      let priority;
      if (e.isChampion && e.aggroUntil > world.time) priority = 0;
      else if (e.isMinion) priority = 1;
      else if (e.isStructure) priority = 2;
      else priority = 3;
      const score = priority * 1000 + d;
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  attack(target, projectiles) {
    this.lungeTimer = 0.25;
    if (this.type === 'melee') {
      target.takeDamage(this.cfg.damage, 'basic', this);
    } else if (projectiles) {
      const from = this.position.clone();
      from.y += 2.4;
      from.x += Math.sin(this.facingAngle) * 0.6;
      from.z += Math.cos(this.facingAngle) * 0.6;
      projectiles.spawn({
        from, target, damage: this.cfg.damage, kind: 'basic', source: this,
        speed: this.cfg.projectileSpeed, color: TEAM_COLORS[this.team].glow, size: 0.22
      });
    }
  }

  // ---------- CẬP NHẬT ----------
  update(dt, world, projectiles) {
    if (this.isDead) {
      this.deathTimer -= dt;
      this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, -Math.PI / 2, 10 * dt);
      this.group.position.y -= dt * 1.2;
      if (this.deathTimer <= 0) this.removed = true;
      return;
    }

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      if (this.hitFlash <= 0) this.body.material = this.bodyMat;
    }

    this.status.update(dt);
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.lungeTimer > 0) this.lungeTimer -= dt;

    let moving = false;
    if (!this.status.isControlled) {
      // Chọn lại mục tiêu định kỳ hoặc khi mục tiêu cũ không còn hợp lệ
      this.retargetTimer -= dt;
      if (!this.isValidTarget(this.target, world) || this.retargetTimer <= 0) {
        const keep = this.isValidTarget(this.target, world) ? this.target : null;
        const fresh = this.pickTarget(world);
        // Giữ mục tiêu cũ trừ khi có tướng gây hấn (ưu tiên 0)
        this.target = (fresh && fresh.isChampion && fresh.aggroUntil > world.time) ? fresh : (keep || fresh);
        this.retargetTimer = 0.4;
      }

      if (this.target) {
        const t = this.target;
        const edge = horizontalDistance(this.position, t.position) - t.hitRadius;
        this.faceTowards(t.position);
        if (edge > this.cfg.range) {
          this.moveTowards(t.position, dt);
          moving = true;
        } else if (this.attackCooldown <= 0) {
          this.attack(t, projectiles);
          this.attackCooldown = this.cfg.interval;
        }
      } else {
        // Không có địch: tiến theo đường về phía nhà địch (dừng trước nhà chính)
        const goalZ = this.laneDir * (MAP.spawnZ - 6);
        const goal = new THREE.Vector3(this.position.x * 0.98, 0, goalZ);
        if (Math.abs(this.position.z - goalZ) > 1) {
          this.moveTowards(goal, dt);
          moving = true;
        }
      }
    }

    // Hoạt ảnh: bước chân + vung vũ khí
    this.isMoving = moving; // gửi cho máy khách khi chơi qua mạng
    if (moving) this.walkCycle += dt * 10;
    const swing = moving ? Math.sin(this.walkCycle) * 0.5 : 0;
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    const lunge = this.lungeTimer > 0 ? Math.sin((this.lungeTimer / 0.25) * Math.PI) : 0;
    this.arm.rotation.x = -lunge * 1.4;

    let diff = this.facingAngle - this.root.rotation.y;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, 12 * dt);

    this.group.position.copy(this.position);
  }

  faceTowards(pos) {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    if (dx * dx + dz * dz > 0.0025) this.facingAngle = Math.atan2(dx, dz);
  }

  moveTowards(pos, dt) {
    const dx = pos.x - this.position.x;
    const dz = pos.z - this.position.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.01) return;
    const step = Math.min(d, this.cfg.speed * dt);
    this.position.x += (dx / d) * step;
    this.position.z += (dz / d) * step;
    this.facingAngle = Math.atan2(dx, dz);
  }

  dispose() {
    this.scene.remove(this.group);
    this.status.clear();
    this.netStunFx?.destroy();
    this.netStunFx = null;
    this.group.traverse(o => {
      if (o.isMesh) o.geometry.dispose();
    });
    for (const m of this.materials) m.dispose();
    this.flashMat.dispose();
  }
}

// ========================================================
// SINH LÍNH THEO ĐỢT CHO CẢ HAI PHE
// ========================================================
export class MinionSpawner {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.minions = [];
    this.waveTimer = MINION.firstWaveAt;
    this.queue = []; // { team, type, delay }
    this.waveCount = 0;
    this.onSpawn = null;
    this.onRemove = null;
  }

  spawnWave() {
    this.waveCount++;
    MINION.wave.forEach((type, i) => {
      for (const team of ['blue', 'red']) {
        this.queue.push({ team, type, delay: i * MINION.spawnGap });
      }
    });
  }

  spawnOne(team, type) {
    const z = team === 'blue' ? MAP.minionSpawnZ : -MAP.minionSpawnZ;
    const x = (Math.random() - 0.5) * 3;
    const m = new Minion(this.scene, team, type, new THREE.Vector3(x, 0, z));
    this.world.add(m);
    this.minions.push(m);
    if (this.onSpawn) this.onSpawn(m);
    return m;
  }

  update(dt, projectiles) {
    this.waveTimer -= dt;
    if (this.waveTimer <= 0) {
      this.spawnWave();
      this.waveTimer = MINION.waveInterval;
    }

    for (let i = this.queue.length - 1; i >= 0; i--) {
      this.queue[i].delay -= dt;
      if (this.queue[i].delay <= 0) {
        this.spawnOne(this.queue[i].team, this.queue[i].type);
        this.queue.splice(i, 1);
      }
    }

    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i];
      m.update(dt, this.world, projectiles);
      if (m.removed) {
        this.world.remove(m);
        if (this.onRemove) this.onRemove(m);
        m.dispose();
        this.minions.splice(i, 1);
      }
    }
  }
}
