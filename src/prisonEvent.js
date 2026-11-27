import { addRuby, getRuby } from './wallet.js';
import { grantSkin, ownsSkin, SKINS } from './skins.js';
import { grantCosmetic, ownsCosmetic, COSMETICS } from './profile.js';
import { TRIAL, TRIALS } from './kingTrial.js';
import { makeGiftCode, parseGiftCode } from './giftCode.js';

// ========================================================
// SỰ KIỆN HỢP TÁC LIFEQUEST × LIFE ARENA: NGỤC LINH HỒN CÁC VỊ VUA (đợt 1, 27/11/2026)
// Hoàng đế Oriaris Aris bị quỷ Vocalt nhốt bằng 7 xiềng xích, mỗi xích giữ bởi linh hồn một vị vua.
// 7 phòng giam lần lượt: mỗi phòng 3 nhiệm vụ, xong cả 3 thì vị vua yên nghỉ -> 1 xích đứt + quà.
// Chỉ phòng đang mở (phòng đầu tiên chưa giải phóng) mới tính tiến độ. Đứt đủ 7 xích: skin Shine Emperor Aris.
// Nhiệm vụ hằng ngày cho Linh Hồn Ấn, đổi quà ở Cửa hàng Ngục (đợt 2: thêm 5 skin, cửa hàng, giao diện, khung tên).
// Tiến độ lưu trên máy (localStorage).
// ========================================================

const RANGED = new Set(['mage', 'archer', 'beast', 'frost', 'shadow']);
const hardBot = (s) => !s.online && s.diff === 'hard';

// Mỗi nhiệm vụ: target + gain(s, m) = lượng cộng thêm sau 1 trận (s = số liệu trận, m = trạng thái nhiệm vụ).
// mode 'max': tiến độ = giá trị lớn nhất (chuỗi thắng); 'set': đếm phần tử khác nhau (tướng khác nhau)
export const KINGS = [
  {
    name: 'Vua Phương Bắc', era: 'Thế kỷ IV', lie: 'He will freeze the north.',
    reward: { ruby: 150, seals: 2, skin: 'golem-wall' },
    missions: [
      { id: 'r1-win', text: 'Thắng 1 trận bất kỳ', target: 1, gain: (s) => s.win ? 1 : 0 },
      { id: 'r1-kills', text: 'Hạ 5 tướng địch', target: 5, gain: (s) => s.kills },
      { id: 'r1-tower', text: 'Phá 1 trụ đối thủ', target: 1, gain: (s) => s.towers }
    ]
  },
  {
    name: 'Vua Sa Mạc', era: 'Thế kỷ VI', lie: 'He will dry every river.',
    reward: { ruby: 200, seals: 2 },
    missions: [
      { id: 'r2-ranged', text: 'Thắng bot Thường / Khó bằng tướng đánh xa', target: 1, gain: (s) => s.win && !s.online && s.diff !== 'easy' && RANGED.has(s.champ) ? 1 : 0 },
      { id: 'r2-dmg', text: 'Gây 30.000 sát thương lên tướng địch', target: 30000, gain: (s) => s.champDamage },
      { id: 'r2-play', text: 'Chơi 3 trận', target: 3, gain: () => 1 }
    ]
  },
  {
    name: 'Vua Biển Băng', era: 'Thế kỷ IX', lie: 'He will sink the islands.',
    reward: { ruby: 250, seals: 3, skin: 'mage-royal' },
    missions: [
      { id: 'r3-icewater', text: 'Thắng 1 trận bằng Băng Tâm hoặc Hư Thanh', target: 1, gain: (s) => s.win && (s.champ === 'frost' || s.champ === 'mage') ? 1 : 0 },
      { id: 'r3-kills', text: 'Hạ 10 tướng địch', target: 10, gain: (s) => s.kills },
      { id: 'r3-hardplay', text: 'Chơi 2 trận với bot Khó', target: 2, gain: (s) => hardBot(s) ? 1 : 0 }
    ]
  },
  {
    name: 'Vua Rừng Già', era: 'Thế kỷ XI', lie: 'He will burn the old forests.',
    reward: { ruby: 300, seals: 3 },
    missions: [
      { id: 'r4-hard', text: 'Thắng bot Khó', target: 1, gain: (s) => s.win && hardBot(s) ? 1 : 0 },
      { id: 'r4-clean', text: 'Thắng 1 trận mà chết không quá 3 mạng', target: 1, gain: (s) => s.win && s.deaths <= 3 ? 1 : 0 },
      { id: 'r4-dmg', text: 'Gây 60.000 sát thương lên tướng địch', target: 60000, gain: (s) => s.champDamage }
    ]
  },
  {
    name: 'Vua Hỏa Sơn', era: 'Thế kỷ XIV', lie: 'He will wake the volcanoes.',
    reward: { ruby: 350, seals: 4, skin: 'archer-banner' },
    missions: [
      { id: 'r5-champs', text: 'Thắng bằng 3 tướng khác nhau', target: 3, mode: 'set', key: (s) => s.win ? s.champ : null },
      { id: 'r5-kills', text: 'Hạ 20 tướng địch', target: 20, gain: (s) => s.kills },
      { id: 'r5-towers', text: 'Phá 3 trụ đối thủ', target: 3, gain: (s) => s.towers }
    ]
  },
  {
    name: 'Vua Bóng Đêm', era: 'Thế kỷ XVII', lie: 'He will put out every star.',
    reward: { ruby: 400, seals: 4 },
    missions: [
      { id: 'r6-friend', text: 'Chơi 1 trận với bạn (qua mạng)', target: 1, gain: (s) => s.online ? 1 : 0 },
      { id: 'r6-items', text: 'Kết thúc 1 trận với đủ 4 món đồ', target: 1, gain: (s) => s.items >= 4 ? 1 : 0 },
      { id: 'r6-wins', text: 'Thắng 5 trận', target: 5, gain: (s) => s.win ? 1 : 0 }
    ]
  },
  {
    name: 'Vua Thời Bắc Ire', era: '70 năm trước', lie: 'He will conquer every land.',
    note: 'Vị vua cuối cùng và khó thuyết phục nhất. Ông từng biết Gusest khi Gusest mới 20 tuổi.',
    reward: { skin: 'brawler-gusest', seals: 5 },
    missions: [
      { id: 'r7-gusest', text: 'Thắng bot Khó bằng Hùng Chấn', target: 1, gain: (s) => s.win && hardBot(s) && s.champ === 'brawler' ? 1 : 0 },
      { id: 'r7-streak', text: 'Thắng 3 trận liên tiếp', target: 3, mode: 'max', value: (s, st) => st.streak },
      { id: 'r7-hard3', text: 'Thắng bot Khó 3 lần', target: 3, gain: (s) => s.win && hardBot(s) ? 1 : 0 }
    ]
  }
];
export const FINAL_REWARD = { skin: 'tyrant-aris', cosmetic: 'title-liberator' };

// Nhiệm vụ hằng ngày -> Linh Hồn Ấn
export const DAILY = [
  { id: 'login', text: 'Vào game', target: 1, seals: 1 },
  { id: 'play', text: 'Chơi 2 trận', target: 2, seals: 2 },
  { id: 'win', text: 'Thắng 1 trận', target: 1, seals: 3 }
];

// ---------- LƯU TRÊN MÁY ----------
const KEY = 'lifeArena.event.prison';
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
function fresh() {
  return { freed: 0, progress: {}, sets: {}, streak: 0, seals: 0, seenBreaks: 0, introSeen: false, daily: { date: today(), counts: {}, done: [] } };
}
export function loadEvent() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object') return fresh();
    const st = { ...fresh(), ...v };
    if (!st.daily || st.daily.date !== today()) st.daily = { date: today(), counts: {}, done: [] };
    return st;
  } catch { return fresh(); }
}
function saveEvent(st) {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* bỏ qua */ }
}

export const missionProgress = (st, m) => Math.min(m.target, st.progress[m.id] ?? 0);
export const roomDone = (st, i) => KINGS[i].missions.every(m => missionProgress(st, m) >= m.target);
export const allFreed = (st) => st.freed >= KINGS.length;

// Cộng nhiệm vụ hằng ngày; trả về danh sách nhiệm vụ vừa xong
function bumpDaily(st, id, n, out) {
  const d = DAILY.find(x => x.id === id);
  if (!d || st.daily.done.includes(id)) return;
  st.daily.counts[id] = (st.daily.counts[id] ?? 0) + n;
  if (st.daily.counts[id] >= d.target) {
    st.daily.done.push(id);
    st.seals += d.seals;
    out.push({ type: 'daily', text: d.text, seals: d.seals });
  }
}

// Mở game (màn hình chính): nhiệm vụ "Vào game" hằng ngày
export function checkInDaily() {
  const st = loadEvent();
  const out = [];
  bumpDaily(st, 'login', 1, out);
  saveEvent(st);
  syncRewards(st);
  return out;
}

// Đợt 2 thêm skin vào quà phòng 1 / 3 / 5: ai đã giải phóng các phòng đó từ đợt 1 thì nhận bù
export function syncRewards(st = loadEvent()) {
  for (let i = 0; i < Math.min(st.freed, KINGS.length); i++) if (KINGS[i].reward.skin) grantSkin(KINGS[i].reward.skin);
  if (allFreed(st)) { grantSkin(FINAL_REWARD.skin); grantCosmetic(FINAL_REWARD.cosmetic); }
}

// Giải phóng các phòng đã đủ nhiệm vụ (lần lượt), phát quà. Trả về danh sách quà.
function freeRooms(st, out) {
  while (st.freed < KINGS.length && roomDone(st, st.freed)) {
    const king = KINGS[st.freed];
    const r = king.reward;
    if (r.ruby) addRuby(r.ruby);
    if (r.seals) st.seals += r.seals;
    if (r.skin) grantSkin(r.skin);
    out.push({ type: 'room', room: st.freed, king: king.name, ...r, skinName: r.skin ? SKINS[r.skin].name : null });
    st.freed++;
    if (st.freed === KINGS.length) {
      grantSkin(FINAL_REWARD.skin);
      grantCosmetic(FINAL_REWARD.cosmetic);
      out.push({ type: 'final', skin: FINAL_REWARD.skin, skinName: SKINS[FINAL_REWARD.skin].name, title: COSMETICS[FINAL_REWARD.cosmetic].name });
    }
  }
}

// Ghi 1 trận vừa xong. s = { win, online, diff, champ, kills, deaths, champDamage, towers, items }.
// Trả về { rewards: [...], progressed: [{ text, before, after, target }] }
export function recordMatch(s) {
  const st = loadEvent();
  const out = [];
  const progressed = [];
  st.streak = s.win ? (st.streak ?? 0) + 1 : 0;
  bumpDaily(st, 'play', 1, out);
  if (s.win) bumpDaily(st, 'win', 1, out);

  if (st.freed < KINGS.length) {
    for (const m of KINGS[st.freed].missions) {
      const before = missionProgress(st, m);
      if (before >= m.target) continue;
      let after = before;
      if (m.mode === 'set') {
        const k = m.key(s);
        const set = new Set(st.sets[m.id] ?? []);
        if (k) set.add(k);
        st.sets[m.id] = [...set];
        after = set.size;
      } else if (m.mode === 'max') {
        after = Math.max(before, m.value(s, st));
      } else {
        after = before + Math.max(0, Math.round(m.gain(s) || 0));
      }
      after = Math.min(m.target, after);
      st.progress[m.id] = after;
      if (after > before) progressed.push({ text: m.text, before, after, target: m.target });
    }
    freeRooms(st, out);
  }
  saveEvent(st);
  return { rewards: out, progressed };
}

// Màn hình ngục: những xích vừa đứt mà người chơi chưa xem hiệu ứng
export function takeNewBreaks() {
  const st = loadEvent();
  const from = st.seenBreaks ?? 0;
  st.seenBreaks = st.freed;
  saveEvent(st);
  return { from, to: st.freed };
}

export function markIntroSeen() {
  const st = loadEvent();
  st.introSeen = true;
  saveEvent(st);
}

// ---------- CỬA HÀNG NGỤC: tiêu Linh Hồn Ấn ----------
// Shine Emperor Aris KHÔNG bán: chỉ nhận khi tự tay giải phóng đủ 7 vị vua.
export const PRISON_SHOP = [
  { id: 'vampire-vocalt', type: 'skin', price: 40 },
  { id: 'shadow-envoy', type: 'skin', price: 30 },
  { id: 'frame-tyrant', type: 'cosmetic', price: 20 },
  { id: 'theme-prison', type: 'cosmetic', price: 15 }
];
// Thiếu Ấn thì đổi Ruby lấy Ấn
export const RUBY_PER_SEAL = 100;

export const shopOwned = (item) => item.type === 'skin' ? ownsSkin(item.id) : ownsCosmetic(item.id);

// Mua 1 món. Trả về { ok, reason }
export function buyShopItem(id) {
  const item = PRISON_SHOP.find(x => x.id === id);
  if (!item) return { ok: false, reason: 'Không có món này' };
  if (shopOwned(item)) return { ok: false, reason: 'Đã có rồi' };
  const st = loadEvent();
  if (st.seals < item.price) return { ok: false, reason: `Thiếu ${item.price - st.seals} Linh Hồn Ấn` };
  st.seals -= item.price;
  saveEvent(st);
  if (item.type === 'skin') grantSkin(item.id); else grantCosmetic(item.id);
  return { ok: true };
}

// Đổi n Linh Hồn Ấn bằng Ruby
export function exchangeRuby(n = 1) {
  n = Math.max(1, Math.floor(n));
  const cost = n * RUBY_PER_SEAL;
  if (getRuby() < cost) return { ok: false, reason: `Cần ${cost} Ruby` };
  addRuby(-cost);
  const st = loadEvent();
  st.seals += n;
  saveEvent(st);
  return { ok: true, seals: st.seals };
}

// ---------- THỬ THÁCH VUA (đợt 3) ----------
// Được đấu: phòng đang mở & các phòng đã giải phóng (đấu lại cho vui, không có quà phòng)
export const trialOpen = (st, room) => room >= 0 && room < KINGS.length && room <= st.freed;

// Ghi kết quả 1 trận Thử Thách Vua. Trả về danh sách quà (cùng dạng recordMatch().rewards)
export function completeTrial(room, win) {
  const st = loadEvent();
  const out = [];
  if (!trialOpen(st, room)) return out;
  if (!win) {
    st.seals += TRIAL.loseSeals;
    out.push({ type: 'trial', win: false, room, king: KINGS[room].name, seals: TRIAL.loseSeals });
    saveEvent(st);
    return out;
  }
  const first = !(st.trialsWon ?? []).length;
  st.trialsWon = [...new Set([...(st.trialsWon ?? []), room])];
  out.push({ type: 'trial', win: true, room, king: KINGS[room].name, trial: TRIALS[room].name });
  if (first && grantCosmetic('killfx-chain')) out.push({ type: 'cosmetic', name: COSMETICS['killfx-chain'].name });
  // Phòng đang mở: linh hồn vua được giải thoát ngay (xong cả 3 nhiệm vụ)
  if (room === st.freed) {
    for (const m of KINGS[room].missions) st.progress[m.id] = m.target;
    freeRooms(st, out);
  }
  saveEvent(st);
  return out;
}

// ---------- MÃ QUÀ TẶNG CHÉO VỚI LIFEQUEST (đợt 3) ----------
// Nhập mã LIFEQUEST (loại G, nhận khi xong Chương 2) -> skin Oriaris Gusest. Mỗi máy dùng 1 mã 1 lần.
export function redeemGiftCode(input) {
  const g = parseGiftCode(input);
  if (!g) return { ok: false, reason: 'Mã không đúng. Kiểm tra lại từng ký tự nhé.' };
  if (g.type !== 'G') return { ok: false, reason: 'Đây là mã để nhập bên LIFEQUEST, không phải Life Arena.' };
  const st = loadEvent();
  st.redeemed ??= [];
  if (st.redeemed.includes(g.code)) return { ok: false, reason: 'Mã này đã dùng trên máy này rồi.' };
  st.redeemed.push(g.code);
  saveEvent(st);
  const fresh = grantSkin('brawler-gusest');
  return { ok: true, skin: 'brawler-gusest', fresh };
}

// Giải phóng đủ 7 vị vua: mã tặng LIFEQUEST (loại A, trang phục Shine Emperor Aris). Tạo 1 lần, lưu lại.
export function lifequestCode() {
  const st = loadEvent();
  if (!allFreed(st)) return null;
  if (!st.lqCode) { st.lqCode = makeGiftCode('A'); saveEvent(st); }
  return st.lqCode;
}
