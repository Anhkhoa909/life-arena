import { FREE_ALL } from './devFree.js';
// ========================================================
// HỒ SƠ NGƯỜI CHƠI (27/11/2026): tên, khung tên, giao diện màn hình chính, danh hiệu, hiệu ứng hạ gục.
// Đồ trang trí lấy từ sự kiện (Cửa hàng Ngục, phần thưởng giải phóng Aris). Lưu trên máy (localStorage).
// ========================================================

export const COSMETICS = {
  // Khung tên: vòng tròn rỗng màu vàng = phù hiệu bậc 8 "Thiên Cùng Bạo Quân" bên LIFEQUEST (chỉ Aris mang)
  'frame-tyrant': {
    id: 'frame-tyrant', kind: 'frame', name: 'Khung "Thiên Cùng Bạo Quân"',
    desc: 'Vòng tròn rỗng màu vàng: phù hiệu bậc 8, bậc được lập ra cho riêng vị Hoàng đế.'
  },
  // Giao diện màn hình chính: ngục tối có xích treo, ánh sáng vàng rọi xuống bệ. Mỗi xích đứt nền sáng thêm.
  'theme-prison': {
    id: 'theme-prison', kind: 'theme', name: 'Giao diện "Ngục Linh Hồn"',
    desc: 'Ngục đá tối, 7 sợi xích treo, ánh vàng rọi xuống bệ tướng. Mỗi xích bạn phá, ngục sáng thêm một chút.'
  },
  // Hiệu ứng hạ gục: hạ tướng địch thì xích vàng siết quanh người rồi vỡ tung (thắng Thử Thách Vua lần đầu)
  'killfx-chain': {
    id: 'killfx-chain', kind: 'killfx', name: 'Hiệu ứng hạ gục "Xích Đứt"',
    desc: 'Hạ tướng địch: một vòng xích vàng siết quanh người rồi vỡ tung, mắt xích văng khắp nơi.'
  },
  // Danh hiệu: giải phóng đủ 7 vị vua
  'title-liberator': {
    id: 'title-liberator', kind: 'title', name: 'Người Giải Phóng',
    desc: 'Đã giải phóng Hoàng đế khỏi Ngục Linh Hồn Các Vị Vua.'
  },
  // Danh hiệu: thắng trận cuối Đại Tiệc Thiên Tài (quỷ Vocalt)
  'title-gala-guest': {
    id: 'title-gala-guest', kind: 'title', name: 'Khách Quý Đại Tiệc',
    desc: 'Đã lột mặt nạ quỷ Vocalt trong Đại Tiệc Thiên Tài.'
  }
};

export const DEFAULT_NAME = 'Người chơi';
const KEY = 'lifeArena.profile';

function fresh() {
  return { name: DEFAULT_NAME, owned: [], frame: null, theme: null, title: null, killfx: null };
}
export function loadProfile() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object') return fresh();
    const p = { ...fresh(), ...v };
    if (!Array.isArray(p.owned)) p.owned = [];
    // Chỉ giữ đồ đang dùng nếu thật sự có
    for (const kind of ['frame', 'theme', 'title', 'killfx']) if (p[kind] && !FREE_ALL && !p.owned.includes(p[kind])) p[kind] = null;
    return p;
  } catch { return fresh(); }
}
function save(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* bỏ qua */ }
}

export const ownsCosmetic = (id) => (FREE_ALL && !!COSMETICS[id]) || loadProfile().owned.includes(id); // localhost: có hết

// Nhận đồ trang trí. Lần đầu nhận thì tự dùng luôn. Trả về true nếu là đồ mới.
export function grantCosmetic(id) {
  const c = COSMETICS[id];
  if (!c) return false;
  const p = loadProfile();
  if (p.owned.includes(id)) return false;
  p.owned.push(id);
  if (!p[c.kind]) p[c.kind] = id;
  save(p);
  return true;
}

// Dùng / bỏ đồ trang trí (id = null: bỏ loại đó)
export function equipCosmetic(kind, id) {
  const p = loadProfile();
  if (id && (!COSMETICS[id] || COSMETICS[id].kind !== kind || !ownsCosmetic(id))) return false;
  p[kind] = id;
  save(p);
  return true;
}

// Đổi tên: cắt khoảng trắng, tối đa 16 ký tự, rỗng thì về tên mặc định
export function setPlayerName(name) {
  const p = loadProfile();
  p.name = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || DEFAULT_NAME;
  save(p);
  return p.name;
}

// Tên + danh hiệu để hiện cho đối thủ khi chơi qua mạng (VD "Life · Người Giải Phóng")
export function profileLabel() {
  const p = loadProfile();
  const t = p.title ? COSMETICS[p.title]?.name : '';
  return t ? `${p.name} · ${t}` : p.name;
}
