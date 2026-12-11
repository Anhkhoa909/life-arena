import { SKINS, ownsSkinSaved, grantSkin } from './skins.js';

// ========================================================
// KHO ĐỒ: hòm quà chờ mở (lưu trên máy, tự đồng bộ lên mạng như mọi khoá lifeArena.*).
// Hòm mở lúc nào cũng được; mở ra chọn đúng 1 skin trong danh sách của loại hòm đó.
// ========================================================

// Loại hòm. pool: các skin được chọn (id + tên + tướng: skin chưa ra mắt vẫn hiện tên, chưa chọn được)
export const CHEST_TYPES = {
  gala: {
    name: 'Hòm Đại Tiệc', icon: '🎁', color: '#ffd76a',
    desc: 'Quà sảnh Đại Tiệc Thiên Tài. Mở ra chọn 1 trong 4 skin quà sảnh mà bạn chưa có.',
    pool: [
      { id: 'archer-leonidas', label: 'Ca Sĩ Nhà Leonidas', champ: 'archer' },
      { id: 'flame-abihinho', label: 'Vệ Sĩ Sòng Bài Abihinho', champ: 'flame' },
      { id: 'brawler-oriaris', label: 'Cận Vệ Oriaris', champ: 'brawler' },
      { id: 'axolotl-venkai', label: 'Vệ Sĩ Báo Đen Venkai', champ: 'axolotl' }
    ]
  }
};

const KEY = 'lifeArena.inventory';
function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    return v && Array.isArray(v.chests) ? v : { chests: [], seq: 0 };
  } catch { return { chests: [], seq: 0 }; }
}
function save(inv) {
  try { localStorage.setItem(KEY, JSON.stringify(inv)); } catch { /* bỏ qua */ }
}

export const listChests = () => load().chests;
export const chestCount = () => load().chests.length;

// from: ghi chú nguồn (vd. "Hồi 1 · sảnh Leonidas")
export function addChest(type, from = '') {
  if (!CHEST_TYPES[type]) return null;
  const inv = load();
  inv.seq = (inv.seq ?? 0) + 1;
  const chest = { uid: `${type}-${Date.now().toString(36)}-${inv.seq}`, type, from, at: Date.now() };
  inv.chests.push(chest);
  save(inv);
  return chest;
}

// Danh sách lựa chọn: skin = null nếu chưa ra mắt; ready = chọn được (đã có trong game & chưa sở hữu)
export function chestChoices(type) {
  return (CHEST_TYPES[type]?.pool ?? []).map(p => {
    const skin = SKINS[p.id] ?? null;
    const owned = !!skin && ownsSkinSaved(p.id);
    return { ...p, skin, owned, ready: !!skin && !owned };
  });
}
export const canOpen = (type) => chestChoices(type).some(c => c.ready);

// Mở hòm: chọn 1 skin -> nhận skin, hòm biến mất. Trả về { ok, skin } hoặc { ok: false, msg }
export function openChest(uid, skinId) {
  const inv = load();
  const k = inv.chests.findIndex(c => c.uid === uid);
  if (k < 0) return { ok: false, msg: 'Không tìm thấy hòm' };
  const choice = chestChoices(inv.chests[k].type).find(c => c.id === skinId);
  if (!choice?.ready) return { ok: false, msg: choice?.owned ? 'Bạn đã có skin này' : 'Skin này chưa ra mắt' };
  inv.chests.splice(k, 1);
  save(inv);
  grantSkin(skinId);
  return { ok: true, skin: choice.skin };
}
