import { GOLD, ITEM_BY_ID, ARMOR_BUFF } from './skillConfig.js';

// ========================================================
// VÀNG & TRANG BỊ
// - Vàng: tự tăng theo thời gian, lính chết gần mình, hạ tướng (có tiền thưởng chuỗi hạ), phá trụ.
// - Đồ: cộng chỉ số vào `unit.bonus` (tính lại mỗi lần mua / bán, xem itemBonus()). Mua trùng món được.
// - Sát thương: itemHit() tính +% sát thương / chí mạng / xuyên giáp của người đánh và giáp của người nhận;
//   mọi takeDamage (tướng, lính, trụ, hình nhân) gọi hàm này nên đồ có tác dụng với mọi chiêu.
// - Hút máu & phản sát thương: World.notifyDamage.
// Máy khách chơi qua mạng (world.puppet) không tự tính: vàng & đồ theo ảnh chụp của chủ phòng.
// ========================================================

// Các chỉ số đồ có thể cộng:
//   damage      +% mọi sát thương gây ra          basicDamage +% sát thương đánh thường
//   skillDamage +% sát thương chiêu                minionDamage +% sát thương lên lính
//   crit        tỉ lệ chí mạng (đánh thường)       critDamage  + hệ số sát thương chí mạng
//   pen         bỏ qua % giáp của đối thủ          attackSpeed +% tốc đánh
//   armor       -% sát thương nhận vào             thorns      phản lại % sát thương nhận vào
//   hp / hpRegen / mana / manaRegen                speed       +% tốc chạy
//   cdr         -% hồi chiêu                       lifesteal   hồi máu theo % sát thương gây ra
//   tenacity    -% thời gian bị khống chế          goldPerSec  + vàng mỗi giây
export const EMPTY_BONUS = Object.freeze({
  damage: 0, basicDamage: 0, skillDamage: 0, minionDamage: 0, crit: 0, critDamage: 0, pen: 0, attackSpeed: 0,
  armor: 0, thorns: 0, hp: 0, hpRegen: 0, mana: 0, manaRegen: 0, speed: 0, cdr: 0, lifesteal: 0, tenacity: 0, goldPerSec: 0
});

// Giới hạn trên của TỪNG chỉ số khi dồn đồ (mua trùng) - người dùng thấy lên đồ mạnh quá (27/11/2026).
// VD 4 Đoạt Mệnh Liêm trước đây: 80% chí mạng x2.75 -> đánh thường gấp ~2.4 lần; giờ tối đa 50% chí mạng.
export const BONUS_CAPS = {
  damage: 0.3, basicDamage: 0.2, skillDamage: 0.35, minionDamage: 0.8,
  crit: 0.5, critDamage: 0.5, pen: 0.4, attackSpeed: 0.5,
  armor: 0.35, thorns: 0.3, hp: 1200, hpRegen: 30, mana: 600, manaRegen: 25,
  speed: 0.25, cdr: 0.3, lifesteal: 0.2, tenacity: 0.5, goldPerSec: 3
};

export const CRIT_BASE = 1.6; // chí mạng gốc: x1.6 sát thương (1.75 -> 1.6; đồ cộng thêm critDamage)

// Cộng chỉ số của danh sách đồ (trùng món thì cộng nhiều lần)
export function itemBonus(itemIds) {
  const b = { ...EMPTY_BONUS };
  for (const id of itemIds) {
    const it = ITEM_BY_ID[id];
    if (!it) continue;
    for (const [k, v] of Object.entries(it.stats)) b[k] = (b[k] || 0) + v;
  }
  for (const [k, cap] of Object.entries(BONUS_CAPS)) b[k] = Math.min(b[k], cap);
  return b;
}

const isBasic = (kind) => kind === 'basic' || kind === 'crit';

// Sát thương sau khi tính đồ -> [lượng, kiểu hiển thị] (chí mạng thì kiểu thành 'crit').
// Không làm tròn: sát thương theo khung hình như suối nhà có số lẻ.
export function itemHit(amount, kind, source, target) {
  const s = source?.bonus;
  const t = target?.bonus;
  let m = source?.powerMult ?? 1; // Thử Thách Vua: linh hồn vua đánh đau hơn
  if (s) {
    m *= 1 + (s.damage || 0);
    if (isBasic(kind)) m *= 1 + (s.basicDamage || 0);
    if (kind === 'skill' || kind === 'ult') m *= 1 + (s.skillDamage || 0);
    if (target?.isMinion) m *= 1 + (s.minionDamage || 0);
    if (isBasic(kind) && s.crit > 0 && Math.random() < s.crit) {
      m *= CRIT_BASE + (s.critDamage || 0);
      kind = 'crit';
    }
  }
  // Giáp từ đồ + giáp từ buff của đồng đội (Campa), tổng có trần
  const buff = target?.buffArmor || 0;
  const raw = buff > 0 ? Math.min(ARMOR_BUFF.totalCap, (t?.armor || 0) + buff) : (t?.armor || 0);
  const armor = raw * (1 - (s?.pen || 0));
  m *= 1 - armor;
  return [m === 1 ? amount : amount * m, kind];
}

// Giữ tương thích: chỉ phần nhân sát thương (không chí mạng)
export function scaleDamage(amount, source, target) {
  const s = source?.bonus;
  const armor = (target?.bonus?.armor || 0) * (1 - (s?.pen || 0));
  return amount * (1 + (s?.damage || 0)) * (1 - armor);
}

// GHÉP ĐỒ: mua `id` khi đang có `items` -> { cost, consume } (cost: vàng phải trả, consume: vị trí ô bị dùng làm nguyên liệu).
// Nguyên liệu lồng nhiều tầng: thiếu món vừa nhưng có nguyên liệu của nó thì dùng luôn nguyên liệu đó
// (VD có Ưng Nhãn Kính + 2 Đoản Đao, mua Phượng Hoàng Vũ = Đoạt Mệnh Liêm(Ưng Nhãn + Đoản Đao) + Đoản Đao).
export function planPurchase(items, id) {
  const it = ITEM_BY_ID[id];
  if (!it) return null;
  const left = items.map((x, i) => ({ id: x, i }));
  const consume = [];
  let value = 0;
  const take = (cid) => {
    const k = left.findIndex(e => e.id === cid);
    if (k >= 0) {
      consume.push(left[k].i);
      value += ITEM_BY_ID[cid]?.price || 0;
      left.splice(k, 1);
      return;
    }
    for (const g of ITEM_BY_ID[cid]?.from || []) take(g);
  };
  for (const c of it.from || []) take(c);
  return { cost: it.price - value, consume };
}

// Các món còn thiếu để có `id` (từ món đó xuống nguyên liệu, theo thứ tự trên xuống) - bot dùng để mua dần
export function missingParts(items, id) {
  const left = [...items];
  const out = [];
  const need = (cid) => {
    const k = left.indexOf(cid);
    if (k >= 0) { left.splice(k, 1); return; }
    out.push(cid);
    for (const g of ITEM_BY_ID[cid]?.from || []) need(g);
  };
  need(id);
  return out;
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
    amount *= champ.goldMult ?? 1; // Giao Kèo (Đại Tiệc): vàng x2
    champ.gold = (champ.gold ?? 0) + amount;
    champ.onGold?.(amount);
  }

  update(dt) {
    if (!this.active) return;
    for (const c of this.champions()) c.gold = (c.gold ?? 0) + (GOLD.perSecond + (c.bonus?.goldPerSec || 0)) * (c.goldMult ?? 1) * dt;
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
      // 2v2 - hỗ trợ: đồng đội của người hạ đứng gần cũng có vàng (1v1 không có ai khác)
      for (const c of enemies) {
        if (c === receiver || c.isDead || dist(c.position, unit.position) > GOLD.assistRange) continue;
        this.give(c, GOLD.assist);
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

// Phản sát thương từ đồ (Gai Giáp...): người nhận đòn phản lại một phần cho kẻ đánh.
// Không phản đòn phản (tránh vòng lặp), không phản lên trụ.
export function applyThorns(target, amount, kind, source) {
  const th = target?.bonus?.thorns || 0;
  if (!th || kind === 'thorns' || !source || source === target || source.isStructure || source.isDead) return;
  if (source.team === target.team || typeof source.takeDamage !== 'function') return;
  source.takeDamage(amount * th, 'thorns', target);
}
