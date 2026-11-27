// ========================================================
// CHỈ SỐ SINH TỒN (MÁU / NĂNG LƯỢNG) KIỂU LIÊN QUÂN
// - current / max, hồi theo thời gian
// - hồi thêm khi thoát giao tranh (không nhận sát thương một lúc)
// - trail: giá trị "máu vừa mất" tụt chậm phía sau thanh chính
// ========================================================

export class Vital {
  // regenWhenEmpty: năng lượng cạn vẫn hồi (true); máu về 0 = chết, không hồi (false)
  constructor({ max, regen = 0, outOfCombatRegen = 0, outOfCombatDelay = 5, regenWhenEmpty = false }) {
    this.max = max;
    this.regenWhenEmpty = regenWhenEmpty;
    this.current = max;
    this.regen = regen;
    this.outOfCombatRegen = outOfCombatRegen;
    this.outOfCombatDelay = outOfCombatDelay;

    this.timeSinceCombat = Infinity;

    // Thanh "vệt mất máu" chạy đuổi theo sau
    this.trail = max;
    this.trailHold = 0;
  }

  get ratio() {
    return this.max > 0 ? this.current / this.max : 0;
  }

  get trailRatio() {
    return this.max > 0 ? this.trail / this.max : 0;
  }

  get isEmpty() {
    return this.current <= 0;
  }

  get inCombat() {
    return this.timeSinceCombat < this.outOfCombatDelay;
  }

  // Nhận sát thương: trả về lượng thực sự bị trừ
  damage(amount) {
    const actual = Math.min(this.current, Math.max(0, amount));
    this.current -= actual;
    this.timeSinceCombat = 0;
    this.trailHold = 0.35; // giữ vệt trắng một chút trước khi tụt
    return actual;
  }

  // Tiêu hao (năng lượng): chỉ trừ nếu đủ
  spend(amount) {
    if (this.current < amount) return false;
    this.current -= amount;
    this.trail = Math.min(this.trail, this.current);
    return true;
  }

  restore(amount) {
    this.current = Math.min(this.max, this.current + Math.max(0, amount));
    if (this.trail < this.current) this.trail = this.current;
  }

  refill() {
    this.current = this.max;
    this.trail = this.max;
    this.timeSinceCombat = Infinity;
    this.trailHold = 0;
  }

  update(dt) {
    this.timeSinceCombat += dt;

    const canRegen = this.current > 0 || this.regenWhenEmpty;
    if (canRegen && this.current < this.max) {
      let rate = this.regen;
      if (!this.inCombat) rate += this.outOfCombatRegen;
      rate *= this.regenMult ?? 1; // Thử Thách Vua "Hạn Hán": hồi máu chậm đi
      this.restore(rate * dt);
    }

    // Vệt mất máu: đứng yên một nhịp rồi tụt nhanh xuống bằng thanh chính
    if (this.trail > this.current) {
      if (this.trailHold > 0) {
        this.trailHold -= dt;
      } else {
        const speed = Math.max(this.max * 0.6, (this.trail - this.current) * 6);
        this.trail = Math.max(this.current, this.trail - speed * dt);
      }
    } else {
      this.trail = this.current;
    }
  }
}
