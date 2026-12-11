import { CHAMP_SHOP, CHAMPIONS } from './skillConfig.js';
import { getRuby, addRuby } from './wallet.js';
import { SKINS, ownsSkin } from './skins.js';
import { FREE_ALL } from './devFree.js';

// ========================================================
// SỞ HỮU TƯỚNG: tướng nào được mang vào trận (Đấu Bot / Đồng đội / Chơi với bạn).
// Đấu tập dùng được mọi tướng (thử trước khi mua). Lưu localStorage (cloudSave tự đẩy lên mạng).
// ========================================================
const KEY = 'lifeArena.champs';
const LOCAL_ONLY = new Set(['lifeArena.device', 'lifeArena.quality']);

const store = (() => { try { return window.localStorage; } catch { return null; } })();

// Đã có dữ liệu chơi từ trước bản khoá tướng (Ruby, skin, hồ sơ, sự kiện, tướng đã chọn...)?
function hasOldData() {
  if (!store) return false;
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k?.startsWith('lifeArena.') && !k.startsWith('lifeArena.__') && !LOCAL_ONLY.has(k) && k !== KEY) return true;
  }
  return false;
}

function load() {
  try {
    const v = JSON.parse(store?.getItem(KEY) || 'null');
    if (v && Array.isArray(v.owned)) return v;
  } catch { /* dữ liệu hỏng: tạo lại */ }
  return null;
}
function save(v) {
  try { store?.setItem(KEY, JSON.stringify(v)); } catch { /* bỏ qua */ }
}

// Chạy ngay khi nạp module (trước khi main.js ghi lifeArena.champ / diff),
// nên lần đầu mở bản này phân biệt được người chơi cũ với máy mới tinh.
let state = load();
if (!state) {
  state = { owned: hasOldData() ? Object.keys(CHAMPIONS) : [], legacy: hasOldData() };
  save(state);
}

const isFree = (id) => CHAMP_SHOP.free.includes(id);
const hasSkinOf = (id) => Object.values(SKINS).some(s => s.champ === id && ownsSkin(s.id));

export function ownsChamp(id) {
  if (!CHAMPIONS[id]) return false;
  if (FREE_ALL) return true; // localhost: mở hết tướng
  return isFree(id) || state.owned.includes(id) || hasSkinOf(id);
}

export const ownedChamps = () => Object.keys(CHAMPIONS).filter(ownsChamp);
export const firstOwnedChamp = (prefer) => (ownsChamp(prefer) ? prefer : ownedChamps()[0] ?? 'brawler');

// Cách mở khoá của 1 tướng (cho cửa hàng / thẻ tướng)
// { kind: 'owned' | 'free' | 'firstWin' | 'buy', price?, starter? }
export function champUnlock(id) {
  if (isFree(id)) return { kind: 'free' };
  if (ownsChamp(id)) return { kind: 'owned' };
  if (id === CHAMP_SHOP.firstWin) return { kind: 'firstWin' };
  if (CHAMP_SHOP.event?.[id]) return { kind: 'event', label: CHAMP_SHOP.event[id] }; // quà sự kiện: không bán
  return { kind: 'buy', price: CHAMP_SHOP.prices[id] ?? 0, starter: CHAMP_SHOP.starter.includes(id) };
}

function grant(id) {
  state = load() ?? state; // có thể vừa đổi ở tab khác / vừa kéo từ mạng
  if (state.owned.includes(id)) return false;
  state.owned.push(id);
  save(state);
  return true;
}

// Mua bằng Ruby. Trả về { ok, reason? }
export function buyChamp(id) {
  const u = champUnlock(id);
  if (u.kind !== 'buy') return { ok: false, reason: u.kind === 'firstWin' ? 'Thắng 1 trận để nhận tướng này' : u.kind === 'event' ? `${u.label} để nhận tướng này` : 'Đã có tướng này' };
  if (getRuby() < u.price) return { ok: false, reason: `Cần ${u.price.toLocaleString('vi-VN')} Ruby` };
  addRuby(-u.price);
  grant(id);
  return { ok: true };
}

// Quà sự kiện (Kirra: thắng trận cuối Đại Tiệc). Trả về true nếu là tướng mới.
export function grantChamp(id) {
  if (!CHAMPIONS[id]) return false;
  return grant(id);
}

// Thắng trận: tặng tướng thắng trận đầu nếu chưa có. Trả về id tướng vừa nhận hoặc null.
export function onMatchWin() {
  const id = CHAMP_SHOP.firstWin;
  if (ownsChamp(id)) return null;
  return grant(id) ? id : null;
}
