import { itemHit } from './economy.js';
import * as THREE from 'three';
import { soundFX } from './audio.js';
import { SKILLS, DUMMY } from './skillConfig.js';
import { Vital } from './vitals.js';

export class TrainingDummy {
  constructor(scene, initialPos = new THREE.Vector3(-7, 0, -11), team = 'red') {
    this.scene = scene;
    this.team = team;
    this.hitRadius = 1.1;
    this.world = null;
    this.initialPos = initialPos.clone();
    this.position = initialPos.clone();
    this.velocity = new THREE.Vector3();
    this.rotZ = 0;
    this.facingAngle = 0;

    // HP (kiểu Liên Quân: có hồi máu khi thoát giao tranh)
    this.health = new Vital({
      max: DUMMY.maxHp,
      outOfCombatRegen: DUMMY.outOfCombatHpRegen,
      outOfCombatDelay: DUMMY.outOfCombatDelay
    });
    this.isDead = false;
    this.respawnTimer = 0;

    this.isDummy = true;
    this.carriedBy = null;     // đang bị Hộ Vệ cõng đi (Cõng Chạy) -> nằm im trên lưng

    // Stun state
    this.isStunned = false;
    this.stunTimer = 0;
    this.stunEffect = null;

    // Pulling state (Chiêu 2 Kéo Về)
    this.isBeingPulled = false;
    this.pullTimer = 0;
    this.pullDuration = 0.28;
    this.pullStartPos = new THREE.Vector3();
    this.pullTargetPos = new THREE.Vector3();

    // Đánh trả (AI đơn giản)
    this.attackCooldown = 1.0;
    this.windupTimer = 0;     // > 0: đang vung đòn
    this.attackPunchAnim = 0; // nhịp "húc" về phía trước khi ra đòn

    // Visual hit flash
    this.isHit = false;
    this.hitTimer = 0;

    // Callbacks
    this.onDamage = null;      // (amount, worldPos, kind) - số sát thương bay lên
    this.onAttackHit = null;   // (target) - khi đòn đánh trả trúng người chơi

    this.group = new THREE.Group();
    this.group.position.copy(this.position);
    this.scene.add(this.group);

    this.buildModel();
  }

  // Giữ API dạng số để code / test cũ vẫn dùng được
  get hp() { return this.health.current; }
  set hp(v) { this.health.current = Math.max(0, Math.min(this.health.max, v)); this.health.trail = this.health.current; }
  get maxHp() { return this.health.max; }

  // Đang bị khống chế -> không thể ra đòn
  get isDisabled() {
    return this.isDead || this.isStunned || this.isBeingPulled || !!this.carriedBy || this.position.y > 0.05;
  }

  // Đang bị cõng thì không bị va chạm đẩy
  get ignoreCollision() {
    return !!this.carriedBy;
  }

  buildModel() {
    this.baseMat = new THREE.MeshStandardMaterial({
      color: 0xd93838, // Crimson Red
      roughness: 0.45,
      metalness: 0.1
    });

    this.hitMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Màu cảnh báo khi đang vung đòn
    this.windupMat = new THREE.MeshStandardMaterial({
      color: 0xff8800,
      emissive: 0xff4400,
      emissiveIntensity: 0.8,
      roughness: 0.4
    });

    const headMat = new THREE.MeshStandardMaterial({
      color: 0xff7744,
      roughness: 0.4
    });

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3d2817 });

    // Phần thân xoay theo hướng người chơi
    this.body = new THREE.Group();
    this.body.rotation.order = 'YXZ'; // xoay hướng trước, rồi mới ngả người theo hướng đó
    this.group.add(this.body);

    const poleGeo = new THREE.CylinderGeometry(0.3, 0.45, 2.0, 16);
    const pole = new THREE.Mesh(poleGeo, woodMat);
    pole.position.y = 1.0;
    pole.castShadow = true;
    this.body.add(pole);

    const bodyGeo = new THREE.BoxGeometry(2.2, 2.4, 1.2);
    this.bodyMesh = new THREE.Mesh(bodyGeo, this.baseMat);
    this.bodyMesh.position.y = 2.8;
    this.bodyMesh.castShadow = true;
    this.body.add(this.bodyMesh);

    const headGeo = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    this.head = new THREE.Mesh(headGeo, headMat);
    this.head.position.y = 4.4;
    this.head.castShadow = true;
    this.body.add(this.head);

    const bullseyeGeo = new THREE.RingGeometry(0.3, 0.6, 16);
    const bullseyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const bullseye = new THREE.Mesh(bullseyeGeo, bullseyeMat);
    bullseye.position.set(0, 2.8, 0.62);
    this.body.add(bullseye);

    // Vòng cảnh báo tầm đánh trên mặt đất (hiện khi đang vung đòn)
    const r = DUMMY.attack.range;
    this.warnMat = new THREE.MeshBasicMaterial({
      color: 0xff3300,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    this.warnDisc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), this.warnMat);
    this.warnDisc.rotation.x = -Math.PI / 2;
    this.warnDisc.position.y = 0.06;
    this.warnDisc.visible = false;
    this.group.add(this.warnDisc);

    this.warnRingMat = new THREE.MeshBasicMaterial({
      color: 0xff5522,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    this.warnRing = new THREE.Mesh(new THREE.RingGeometry(r - 0.15, r, 48), this.warnRingMat);
    this.warnRing.rotation.x = -Math.PI / 2;
    this.warnRing.position.y = 0.07;
    this.warnRing.visible = false;
    this.group.add(this.warnRing);
  }

  // kind: 'basic' | 'crit' | 'skill' | 'ult' - quyết định kiểu số sát thương hiển thị
  takeDamage(amount, kind = 'basic', source = null) {
    if (this.isDead) return 0;
    [amount, kind] = itemHit(amount, kind, source, this); // trang bị của người đánh
    const actual = this.health.damage(amount);
    this.flashHit();

    if (actual > 0) {
      // Số bay lên = toàn bộ sát thương gây ra (kể cả phần dư khi hạ gục), không bị cắt theo máu còn lại
      if (this.onDamage) this.onDamage(amount, this.position, kind);
      this.world?.notifyDamage(this, amount, kind, source);
    }

    if (this.health.isEmpty) {
      this.die();
    }
    return actual;
  }

  flashHit() {
    this.isHit = true;
    this.hitTimer = 0.14;
    this.bodyMesh.material = this.hitMat;
  }

  // Hủy đòn đang vung (bị khống chế / chết)
  cancelWindup() {
    if (this.windupTimer > 0) {
      this.windupTimer = 0;
      this.attackCooldown = Math.max(this.attackCooldown, 0.6);
    }
    this.warnDisc.visible = false;
    this.warnRing.visible = false;
    if (!this.isHit) this.bodyMesh.material = this.baseMat;
  }

  // --- BỊ ĐẨY LÙI (đòn đánh thường, nhảy bổ) ---
  knockback(dir, force, upVelocity = 0) {
    if (this.isDead || this.isBeingPulled) return;
    this.velocity.x = dir.x * force;
    this.velocity.z = dir.z * force;
    this.velocity.y = Math.max(upVelocity, 2.5);
    this.rotZ = (Math.random() - 0.5) * 0.5;
    if (upVelocity > 0) this.cancelWindup();
  }

  // --- CHIÊU 2: BỊ KÉO VỀ & CHOÁNG ---
  // Chỉ xử lý kéo + choáng; sát thương do người tung chiêu gọi takeDamage riêng.
  pullTowards(pullTargetPos, duration = SKILLS.X.pullDuration, stunDuration = SKILLS.X.stun, vfx = null) {
    if (this.isDead) return;

    this.isBeingPulled = true;
    this.pullTimer = 0;
    this.pullDuration = duration;
    this.pullStartPos.copy(this.position);
    this.pullTargetPos.copy(pullTargetPos);
    this.pullTargetPos.y = 0;

    this.velocity.set(0, 0, 0);
    this.cancelWindup();

    if (stunDuration > 0) this.applyStun(stunDuration, vfx); // kéo không choáng (Câu Hồn Tiễn)
  }

  // --- CHIÊU CUỐI: HẤT TUNG & LÀM CHOÁNG ---
  knockup(knockupVelocity = SKILLS.C.knockupVelocity, stunDuration = SKILLS.C.stun, vfx = null) {
    if (this.isDead) return;

    this.isBeingPulled = false;
    this.cancelWindup();
    this.velocity.y = knockupVelocity;
    this.velocity.x = (Math.random() - 0.5) * 3.0;
    this.velocity.z = (Math.random() - 0.5) * 3.0;
    this.rotZ = 0.4;

    this.applyStun(stunDuration, vfx);
  }

  applyStun(duration, vfx) {
    this.isStunned = true;
    this.stunTimer = duration;
    this.cancelWindup();
    soundFX.playStunChime();

    if (this.stunEffect) {
      this.stunEffect.destroy();
      this.stunEffect = null;
    }
    if (vfx) {
      this.stunEffect = vfx.spawnStunStarsEffect(this.group);
    }
  }

  die() {
    this.isDead = true;
    this.respawnTimer = DUMMY.respawnTime;
    this.velocity.set(0, 4.0, 0);
    this.isBeingPulled = false;
    this.isStunned = false;
    this.cancelWindup();
    if (this.stunEffect) {
      this.stunEffect.destroy();
      this.stunEffect = null;
    }
  }

  respawn() {
    this.isDead = false;
    this.health.refill();
    this.position.copy(this.initialPos);
    this.velocity.set(0, 0, 0);
    this.rotZ = 0;
    this.group.rotation.x = 0;
    this.group.rotation.z = 0;
    this.isStunned = false;
    this.isBeingPulled = false;
    this.attackCooldown = 1.0;
    this.cancelWindup();
    if (this.stunEffect) {
      this.stunEffect.destroy();
      this.stunEffect = null;
    }
  }

  // --- AI ĐÁNH TRẢ ---
  // Người chơi trong tầm -> vung đòn (có vòng cảnh báo) -> nếu còn trong tầm thì trúng.
  updateAttack(dt, target) {
    if (!target) return;

    const dx = target.position.x - this.position.x;
    const dz = target.position.z - this.position.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const targetAlive = !target.isDead;

    // Quay mặt về phía người chơi khi ở gần
    if (targetAlive && dist < DUMMY.attack.range * 2.5 && dist > 0.01) {
      this.facingAngle = Math.atan2(dx, dz);
    }

    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    if (this.windupTimer > 0) {
      this.windupTimer -= dt;
      const progress = 1 - this.windupTimer / DUMMY.attack.windup;
      this.warnMat.opacity = 0.12 + progress * 0.3;
      this.warnRing.scale.setScalar(1);
      this.warnDisc.scale.setScalar(Math.max(0.05, progress));

      if (this.windupTimer <= 0) {
        this.windupTimer = 0;
        this.attackCooldown = DUMMY.attack.interval;
        this.attackPunchAnim = 1;
        this.warnDisc.visible = false;
        this.warnRing.visible = false;
        if (!this.isHit) this.bodyMesh.material = this.baseMat;

        // Trúng nếu người chơi vẫn còn trong tầm và không đang lướt
        if (targetAlive && dist <= DUMMY.attack.range && !target.isDashing) {
          target.takeDamage(DUMMY.attack.damage, 'basic', this);
          if (this.onAttackHit) this.onAttackHit(target);
        }
      }
      return;
    }

    if (targetAlive && this.attackCooldown <= 0 && dist <= DUMMY.attack.range) {
      this.windupTimer = DUMMY.attack.windup;
      this.warnDisc.visible = true;
      this.warnRing.visible = true;
      this.warnDisc.scale.setScalar(0.05);
      this.bodyMesh.material = this.windupMat;
    }
  }

  update(dt, target = null) {
    // 1. Dead & Respawn
    if (this.isDead) {
      this.respawnTimer -= dt;
      this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, -Math.PI / 2, 8.0 * dt);
      if (this.respawnTimer <= 0) {
        this.respawn();
      }
      return;
    }

    this.health.update(dt);

    // Đang bị cõng: người cõng đặt vị trí, hình nhân nằm im (không trọng lực, không đánh trả)
    if (this.carriedBy) {
      if (this.windupTimer > 0) this.cancelWindup();
      this.velocity.set(0, 0, 0);
      if (this.isStunned) {
        this.stunTimer -= dt;
        if (this.stunTimer <= 0) this.isStunned = false;
      }
      this.group.position.copy(this.position);
      return;
    }

    // 2. Hit flash (chạy cả khi đang bị kéo để không bị kẹt màu trắng)
    if (this.isHit) {
      this.hitTimer -= dt;
      if (this.hitTimer <= 0) {
        this.isHit = false;
        this.bodyMesh.material = this.windupTimer > 0 ? this.windupMat : this.baseMat;
      }
    }

    // 3. Kéo về mượt mà (Pull Interpolation)
    if (this.isBeingPulled) {
      if (this.stunEffect) this.stunEffect.update(dt);
      this.pullTimer += dt;
      const t = Math.min(1.0, this.pullTimer / this.pullDuration);

      this.position.lerpVectors(this.pullStartPos, this.pullTargetPos, t);
      this.position.y = Math.sin(t * Math.PI) * 1.6;

      if (t >= 1.0) {
        this.isBeingPulled = false;
        this.position.copy(this.pullTargetPos);
        this.position.y = 0;
      }

      this.group.position.copy(this.position);
      return;
    }

    // 4. Stun status
    if (this.isStunned) {
      this.stunTimer -= dt;
      if (this.stunEffect) {
        this.stunEffect.update(dt);
      }
      if (this.stunTimer <= 0) {
        this.isStunned = false;
        if (this.stunEffect) {
          this.stunEffect.destroy();
          this.stunEffect = null;
        }
      }
    }

    // 5. Đánh trả (chỉ khi không bị khống chế)
    if (this.isDisabled) {
      if (this.windupTimer > 0) this.cancelWindup();
    } else {
      this.updateAttack(dt, target);
    }

    // 6. Physics & Velocity
    this.position.addScaledVector(this.velocity, dt);
    this.velocity.x *= Math.max(0, 1 - 6.0 * dt);
    this.velocity.z *= Math.max(0, 1 - 6.0 * dt);

    if (this.position.y > 0) {
      this.velocity.y -= 32.0 * dt;
    } else {
      this.position.y = 0;
      this.velocity.y = 0;
    }

    this.rotZ = THREE.MathUtils.lerp(this.rotZ, 0, 8.0 * dt);
    this.group.rotation.z = this.rotZ;

    // Xoay thân về phía người chơi + ngả ra sau khi vung đòn, húc tới khi ra đòn
    let diff = this.facingAngle - this.body.rotation.y;
    while (diff < -Math.PI) diff += Math.PI * 2;
    while (diff > Math.PI) diff -= Math.PI * 2;
    this.body.rotation.y += diff * Math.min(1, 10 * dt);

    let targetPitch = 0;
    if (this.windupTimer > 0) targetPitch = -0.35;
    if (this.attackPunchAnim > 0) {
      this.attackPunchAnim = Math.max(0, this.attackPunchAnim - dt * 5);
      targetPitch = 0.5 * this.attackPunchAnim;
    }
    this.body.rotation.x = THREE.MathUtils.lerp(this.body.rotation.x, targetPitch, Math.min(1, 18 * dt));

    this.group.position.copy(this.position);
  }
}
