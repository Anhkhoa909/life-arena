import { GOLD, ITEM_BY_ID } from './skillConfig.js';

// ========================================================
// VÀNG & TRANG BỊ
// - Vàng: tự tăng theo thời gian, lính chết gần mình, hạ tướng (có tiền thưởng chuỗi hạ), phá trụ.
// - Đồ: cộng chỉ số vào `unit.bonus` (tính lại mỗi lần mua / bán, xem itemBonus()).
// - Sát thương: scaleDamage() nhân +% sát thương của người đánh và -% giáp của người nhận;
//   mọi takeDamage (tướng, lính, trụ, hình nhân) gọi hàm này nên đồ có tác dụng với mọi chiêu.
// Máy khách chơi qua mạng (world.puppet) không tự tính: vàng & đồ theo ảnh chụp của chủ phòng.
// ========================================================

export const EMPTY_BONUS = Object.freeze({ damage: 0, armor: 0, hp: 0, speed: 0, cdr: 0, lifesteal: 0, mana: 0, manaRegen: 0 });

// Cộng chỉ số của danh sách đồ
export function itemBonus(itemIds) {
  const b = { ...EMPTY_BONUS };
  for (const id of itemIds) {
    const it = ITEM_BY_ID[id];
    if (!it) continue;
    for (const [k, v] of Object.entries(it.stats)) b[k] = (b[k] || 0) + v;
  }
  return b;
}

// Sát thương sau khi tính đồ (không làm tròn: sát thương theo khung hình như suối nhà có số lẻ)
export function scaleDamage(amount, source, target) {
  const dmg = source?.bonus?.damage || 0;
  const armor = target?.bonus?.armor || 0;
  if (!dmg && !armor) return amount;
  return amount * (1 + dmg) * (1 - armor);
}

function dist(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}

export class Economy {
  constructor(world) {
    this.world = world;
  }

  get active() {
    return !this.world.puppet;
  }

  champions() {
    return this.world.units.filter(u => u.isChampion);
  }

  give(champ, amount) {
    if (!champ || amount <= 0) return;
    champ.gold = (champ.gold ?? 0) + amount;
    champ.onGold?.(amount);
  }

  update(dt) {
    if (!this.active) return;
    for (const c of this.champions()) c.gold = (c.gold ?? 0) + GOLD.perSecond * dt;
  }

  onDeath(unit, killer) {
    if (!this.active || !unit) return;
    const enemies = this.champions().filter(c => c.team !== unit.team);

    if (unit.isMinion) {
      // Không bắt đánh đòn cuối: tướng địch (còn sống) đứng gần lính lúc nó chết đều có vàng
      const base = GOLD.minion[unit.type] ?? GOLD.minion.melee;
      for (const c of enemies) {
        if (c.isDead) continue;
        const near = dist(c.position, unit.position) <= GOLD.shareRange;
        if (near || c === killer) this.give(c, base + (c === killer ? GOLD.lastHit : 0));
      }
      return;
    }

    if (unit.isStructure) {
      for (const c of enemies) this.give(c, GOLD.tower);
      return;
    }

    if (unit.isChampion) {
      // Tiền thưởng chuỗi: hạ được tướng đang chuỗi hạ liên tiếp thì thêm vàng (giúp người đang thua lật kèo)
      const bounty = Math.min(unit.killStreak || 0, GOLD.maxStreakBounty) * GOLD.streakBounty;
      unit.killStreak = 0;
      let receiver = killer?.isChampion && killer.team !== unit.team ? killer : null;
      if (!receiver) {
        // Bị trụ / lính / suối kết liễu: tướng địch đứng gần vẫn nhận
        receiver = enemies.find(c => !c.isDead && dist(c.position, unit.position) <= GOLD.assistRange) || null;
      }
      if (receiver) {
        receiver.killStreak = (receiver.killStreak || 0) + 1;
        this.give(receiver, GOLD.kill + bounty);
      }
    }
  }
}

// Hút máu từ đồ: gọi khi `source` gây `amount` sát thương lên `target`
export function applyLifesteal(source, target, amount) {
  const ls = source?.bonus?.lifesteal || 0;
  if (!ls || !source.isChampion || source === target || source.isDead || !source.health) return;
  source.health.restore(amount * ls);
}

