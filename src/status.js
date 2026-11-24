import * as THREE from 'three';
import { soundFX } from './audio.js';

// ========================================================
// TRẠNG THÁI KHỐNG CHẾ & VẬT LÝ BỊ ĐÁNH (dùng chung cho tướng, lính)
// - Choáng, bị kéo, bị đẩy lùi, bị hất tung
// - owner cần có: position (Vector3), group (THREE.Group)
// ========================================================

const GRAVITY = 32.0;

export class UnitStatus {
  constructor(owner, { starHeight = 4.2 } = {}) {
    this.owner = owner;
    this.starHeight = starHeight;

    this.stunTimer = 0;
    this.stunEffect = null;

    this.velocity = new THREE.Vector3();
    this.airborne = false;
    this.launched = false; // đang bay vì BỊ HẤT (khác với tự nhảy) -> bật chống tung hứng

    this.pull = {
      active: false,
      timer: 0,
      duration: 0.25,
      start: new THREE.Vector3(),
      target: new THREE.Vector3()
    };
  }

  get isStunned() { return this.stunTimer > 0; }
  get isPulled() { return this.pull.active; }
  get isAirborne() { return this.airborne; }

  // Đang bị khống chế -> không thể di chuyển / ra đòn
  get isControlled() {
    return this.isStunned || this.isPulled || this.isAirborne;
  }

  applyStun(duration, vfx = null) {
    this.stunTimer = Math.max(this.stunTimer, duration);
    soundFX.playStunChime();
    if (!this.stunEffect && vfx && this.owner.group) {
      this.stunEffect = vfx.spawnStunStarsEffect(this.owner.group);
      this.stunEffect.group.position.y = this.starHeight;
    }
  }

  pullTowards(targetPos, duration, stunDuration, vfx = null) {
    const p = this.pull;
    p.active = true;
    p.timer = 0;
    p.duration = duration;
    p.start.copy(this.owner.position);
    p.target.copy(targetPos);
    p.target.y = 0;
    this.velocity.set(0, 0, 0);
    this.airborne = false;
    this.launched = false;
    if (stunDuration > 0) this.applyStun(stunDuration, vfx);
  }

  // CHỐNG TUNG HỨNG: đang ở trên không thì đòn hất KHÔNG hất cao thêm / kéo dài thời gian bay
  // (chỉ nhận sát thương) -> không bị giữ lơ lửng vô hạn bằng đánh thường.
  knockback(dir, force, upVelocity = 0) {
    if (this.pull.active) return;
    if (this.launched) return;
    this.velocity.x = dir.x * force;
    this.velocity.z = dir.z * force;
    if (upVelocity > 0) {
      this.velocity.y = upVelocity;
      this.airborne = true;
      this.launched = true;
    }
  }

  knockup(upVelocity, stunDuration, vfx = null) {
    if (this.launched) {
      // Đã bay rồi: không hất thêm; choáng chỉ kéo dài tới lúc đang rơi
      if (stunDuration > 0) this.applyStun(Math.min(stunDuration, this.timeToLand()), vfx);
      return;
    }
    this.pull.active = false;
    this.velocity.y = upVelocity;
    this.velocity.x = (Math.random() - 0.5) * 3.0;
    this.velocity.z = (Math.random() - 0.5) * 3.0;
    this.airborne = true;
    this.launched = true;
    if (stunDuration > 0) this.applyStun(stunDuration, vfx);
  }

  // Thời gian còn lại tới khi chạm đất (theo trọng lực)
  timeToLand() {
    const y = Math.max(0, this.owner.position.y);
    const v = this.velocity.y;
    return (v + Math.sqrt(v * v + 2 * GRAVITY * y)) / GRAVITY;
  }

  clear() {
    this.stunTimer = 0;
    this.pull.active = false;
    this.velocity.set(0, 0, 0);
    this.airborne = false;
    this.launched = false;
    if (this.stunEffect) {
      this.stunEffect.destroy();
      this.stunEffect = null;
    }
  }

  update(dt) {
    const pos = this.owner.position;

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      if (this.stunEffect) this.stunEffect.update(dt);
      if (this.stunTimer <= 0) {
        this.stunTimer = 0;
        if (this.stunEffect) {
          this.stunEffect.destroy();
          this.stunEffect = null;
        }
      }
    }

    // Bị kéo: nội suy thẳng về điểm đích, bay bổng nhẹ
    if (this.pull.active) {
      const p = this.pull;
      p.timer += dt;
      const t = Math.min(1, p.timer / p.duration);
      pos.lerpVectors(p.start, p.target, t);
      pos.y = Math.sin(t * Math.PI) * 1.6;
      if (t >= 1) {
        p.active = false;
        pos.y = 0;
      }
      return;
    }

    // Đẩy lùi theo phương ngang (giảm dần)
    if (this.velocity.x !== 0 || this.velocity.z !== 0) {
      pos.x += this.velocity.x * dt;
      pos.z += this.velocity.z * dt;
      const damp = Math.max(0, 1 - 6.0 * dt);
      this.velocity.x *= damp;
      this.velocity.z *= damp;
      if (Math.abs(this.velocity.x) < 0.05) this.velocity.x = 0;
      if (Math.abs(this.velocity.z) < 0.05) this.velocity.z = 0;
    }

    // Trên không: trọng lực
    if (this.airborne) {
      pos.y += this.velocity.y * dt;
      this.velocity.y -= GRAVITY * dt;
      if (pos.y <= 0) {
        pos.y = 0;
        this.velocity.y = 0;
        this.airborne = false;
        this.launched = false;
      }
    }
  }
}
