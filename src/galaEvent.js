import { addRuby } from './wallet.js';
import { addChest, CHEST_TYPES } from './inventory.js';
import { COSMETICS, grantCosmetic } from './profile.js';
import { grantChamp } from './champOwnership.js';

// ========================================================
// SỰ KIỆN ĐẠI TIỆC THIÊN TÀI (thiết kế: docs/su-kien-dai-tiec-nam-thien-tai.md, 10/12/2026)
// Thế kỷ XX, nhà Leonidas mở 4 đêm dạ tiệc mặt nạ mừng các thiên tài mới sinh của 4 gia tộc.
// 4 sảnh = 4 hồi, mở lần lượt: mỗi sảnh 3 nhiệm vụ + 1 Thử Thách Gia Tộc, xong cả 3 nhiệm vụ
// (hoặc thắng Thử Thách) thì qua hồi. Tiền sự kiện: Thiệp Mời Vàng (✉).
// Tiến độ lưu trên máy (localStorage), cùng kiểu sự kiện Ngục Linh Hồn (prisonEvent.js).
// ========================================================

// Số sảnh đã ra mắt (sự kiện ra theo đợt): sảnh sau chưa mở thì hiện "Sắp mở"
export const OPEN_HALLS = 4;

const hardBot = (s) => !s.online && s.diff === 'hard';

// Mỗi nhiệm vụ: target + gain(s) = lượng cộng thêm sau 1 trận; mode 'max': lấy giá trị lớn nhất (chuỗi thắng)
// reward.chest: qua sảnh nhận 1 hòm vào Kho đồ (inventory.js), mở lúc nào cũng được, chọn 1 trong 4 skin quà sảnh.
export const HALLS = [
  {
    house: 'Leonidas', name: 'Đêm Khai Tiệc', icon: '🎭', color: '#ff6b8a',
    quote: 'Tonight, everyone is someone else.',
    story: 'Nhà Leonidas mở màn đại tiệc mừng bé Leonidas Ivra, đứa trẻ "nghe thấy màu sắc, nhìn thấy âm nhạc". Ai cũng đeo mặt nạ. Có một vị khách mặt nạ đen không xưng danh tính, đứng lặng nhìn những chiếc nôi.',
    reward: { ruby: 150, invites: 3, chest: 'gala' },
    missions: [
      { id: 'h1-play', text: 'Chơi 3 trận', target: 3, gain: () => 1 },
      { id: 'h1-kills', text: 'Hạ 5 tướng địch', target: 5, gain: (s) => s.kills },
      { id: 'h1-win', text: 'Thắng 1 trận bất kỳ', target: 1, gain: (s) => s.win ? 1 : 0 }
    ]
  },
  {
    house: 'Abihinho', name: 'Bàn Cược Vàng', icon: '💰', color: '#ffd76a',
    quote: 'Everything has a price. Even a child\'s cry.',
    story: 'Giữa ván cược lớn nhất thế kỷ, bé Abihinho Mirou bỗng khóc thét. Trên cổ tay bé hiện ra một ấn ký tím nhỏ. Mọi người cho là vết bớt.',
    reward: { ruby: 200, invites: 3, chest: 'gala' },
    missions: [
      { id: 'h2-items', text: 'Kết thúc 1 trận với đủ 4 món đồ', target: 1, gain: (s) => s.items >= 4 ? 1 : 0 },
      { id: 'h2-dmg', text: 'Gây 30.000 sát thương lên tướng địch', target: 30000, gain: (s) => s.champDamage },
      { id: 'h2-win', text: 'Thắng bot Thường hoặc Khó', target: 1, gain: (s) => s.win && !s.online && s.diff !== 'easy' ? 1 : 0 }
    ]
  },
  {
    house: 'Oriaris', name: 'Lễ Ban Danh Aris', icon: '⚔', color: '#e8b04a',
    quote: 'One world. One throne. One name.',
    story: 'Đến lượt bé Oriaris Aris bị ấn ký tím, ngay giữa buổi lễ đặt tên. Nhà Oriaris nổi giận. Mọi nghi ngờ đổ dồn về Venkai, gia tộc "man rợ" có đứa trẻ biết nói chuyện với dã thú.',
    reward: { ruby: 250, invites: 4, chest: 'gala' },
    missions: [
      { id: 'h3-towers', text: 'Phá 3 trụ đối thủ', target: 3, gain: (s) => s.towers },
      { id: 'h3-kills', text: 'Hạ 10 tướng địch', target: 10, gain: (s) => s.kills },
      { id: 'h3-champ', text: 'Thắng 1 trận bằng Terro hoặc Solva', target: 1, gain: (s) => s.win && (s.champ === 'brawler' || s.champ === 'tyrant') ? 1 : 0 }
    ]
  },
  {
    house: 'Venkai', name: 'Cuộc Săn Trong Vườn Đêm', icon: '🐆', color: '#3fd49a',
    quote: 'The wild ones smell what the noble ones cannot.',
    story: 'Bị ba nhà quay lưng, Venkai Morra vẫn âm thầm lần theo mùi lưu huỳnh trong khu vườn đêm. Bé Kaelo khóc mỗi khi vị khách mặt nạ đen đi ngang.',
    reward: { ruby: 300, invites: 5, chest: 'gala' },
    missions: [
      { id: 'h4-champ', text: 'Thắng 1 trận bằng Fera hoặc Axo', target: 1, gain: (s) => s.win && (s.champ === 'beast' || s.champ === 'axolotl') ? 1 : 0 },
      { id: 'h4-clean', text: 'Thắng 1 trận mà chết không quá 3 mạng', target: 1, gain: (s) => s.win && s.deaths <= 3 ? 1 : 0 },
      { id: 'h4-streak', text: 'Thắng 3 trận liên tiếp', target: 3, mode: 'max', value: (s, st) => st.streak }
    ]
  }
];

// Thử Thách Gia Tộc: bot Khó tăng sức + luật riêng mỗi sảnh. Vào trận: ?mode=1v1&gala=<sảnh 0..3>
export const GALA_TRIAL = {
  botHp: 1.2,
  botDamage: 1.1,
  deathsToLose: 5,
  loseInvites: 1     // thua vẫn được 1 Thiệp Mời
};
export const GALA_TRIALS = [
  { name: 'Vũ Hội Mặt Nạ', icon: '🎭', rule: 'masquerade', desc: 'Đối thủ đeo mặt nạ: không thấy tên, không thấy thanh máu. Chỉ đoán được qua dáng tướng.' },
  { name: 'Giao Kèo', icon: '💰', rule: 'contract', desc: 'Vàng kiếm được nhân đôi (cả bạn lẫn khách), nhưng mỗi lần chết mất nửa số vàng đang có.' },
  { name: 'Đấu Danh Dự', icon: '⚔', rule: 'honor', deaths: 3, desc: 'Không có lính. Ai hạ đối thủ 3 lần trước thì thắng.' },
  { name: 'Đêm Săn', icon: '🌑', rule: 'night', desc: 'Bạn chỉ nhìn thấy trong vòng 13 mét quanh mình.' }
];

// TRẬN CUỐI: Vị Khách Không Mời (mở khi xong cả 4 hồi). Vào trận: ?mode=1v1&gala=final
// Đối thủ: quỷ Vocalt = bot Khó Noxa mặc skin "Vua Đen Vocalt", mạnh như linh hồn vua.
// Luật Ấn Ký Tím (galaFinal.js): cứ `every` giây gieo ấn lên bạn, `fuse` giây sau ấn nổ, trừ khi bạn đánh trúng hắn trước.
export const GALA_FINAL = {
  name: 'Vị Khách Không Mời', icon: '🟣', rule: 'mark',
  champ: 'vampire', skin: 'vampire-vocalt',
  botHp: 1.3, botDamage: 1.15, deaths: 5,
  loseInvites: 1,
  title: 'title-gala-guest',
  rewardChamp: 'hunter',  // tướng quà: Kirra · Liệp Quỷ Sư
  desc: 'Cứ 10 giây Vocalt gieo ấn tím lên bạn. 3 giây sau ấn nổ (mất 12% máu tối đa, chậm 40%), trừ khi bạn đánh trúng hắn trước khi ấn nổ.',
  story: 'Venkai Morra giật phăng chiếc mặt nạ đen. Bên dưới là quỷ Vocalt. Hắn đã gieo ấn ký lên những thiên tài để sau này chiếm lấy họ, và bé Aris là món mồi hắn thèm nhất.',
  ending: 'Vocalt tháo chạy vào bóng đêm, nhưng ấn ký trên tay bé Aris không xoá được. Ba gia tộc cúi đầu xin lỗi nhà Venkai.',
  epilogue: 'Đêm ấy, nhà Venkai không còn bị gọi là man rợ. Còn ấn ký tím trên tay đứa bé nhà Oriaris thì cứ lặng lẽ chờ, suốt bảy mươi năm.'
};
export const MARK_RULE = { every: 10, fuse: 3, damage: 0.12, slow: 0.4, slowDur: 1.5, range: 18, first: 6 };

// Nhiệm vụ hằng ngày -> Thiệp Mời. Giờ Khiêu Vũ (20h-22h): nhân đôi.
export const GALA_DAILY = [
  { id: 'login', text: 'Vào game', target: 1, invites: 1 },
  { id: 'play', text: 'Chơi 2 trận', target: 2, invites: 2 },
  { id: 'win', text: 'Thắng 1 trận', target: 1, invites: 3 }
];
export const DANCE_HOUR = { from: 20, to: 22 };
export const isDanceHour = (d = new Date()) => d.getHours() >= DANCE_HOUR.from && d.getHours() < DANCE_HOUR.to;

// ---------- LƯU TRÊN MÁY ----------
const KEY = 'lifeArena.event.gala';
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
function fresh() {
  return { done: 0, progress: {}, streak: 0, invites: 0, seenDone: 0, introSeen: false, trialsWon: [], chestsGiven: 0, daily: { date: today(), counts: {}, done: [] } };
}
export function loadGala() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!v || typeof v !== 'object') return fresh();
    const st = { ...fresh(), ...v };
    if (!st.daily || st.daily.date !== today()) st.daily = { date: today(), counts: {}, done: [] };
    return st;
  } catch { return fresh(); }
}
function saveGala(st) {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* bỏ qua */ }
}

export const galaMissionProgress = (st, m) => Math.min(m.target, st.progress[m.id] ?? 0);
export const hallDone = (st, i) => HALLS[i].missions.every(m => galaMissionProgress(st, m) >= m.target);
// Sảnh đang mở: sảnh đầu tiên chưa xong, và đã ra mắt
export const currentHall = (st) => (st.done < OPEN_HALLS ? st.done : -1);
export const hallState = (st, i) => (i < st.done ? 'done' : i >= OPEN_HALLS ? 'soon' : i === st.done ? 'current' : 'locked');

function bumpDaily(st, id, n, out) {
  const d = GALA_DAILY.find(x => x.id === id);
  if (!d || st.daily.done.includes(id)) return;
  st.daily.counts[id] = (st.daily.counts[id] ?? 0) + n;
  if (st.daily.counts[id] >= d.target) {
    const dance = isDanceHour();
    const gain = d.invites * (dance ? 2 : 1);
    st.daily.done.push(id);
    st.invites += gain;
    out.push({ type: 'gala-daily', text: d.text, invites: gain, dance });
  }
}

// Mở game: nhiệm vụ "Vào game" + phát bù hòm quà cho sảnh đã qua (bản cũ phát skin, chưa phát hòm)
export function checkInGala() {
  const st = loadGala();
  const out = [];
  bumpDaily(st, 'login', 1, out);
  giveChests(st);
  if (st.finalWon) grantChamp(GALA_FINAL.rewardChamp); // thắng Vocalt trước khi Kirra ra mắt: phát bù
  saveGala(st);
  return out;
}

// Mỗi sảnh đã qua = 1 hòm (đếm chestsGiven để không phát trùng)
function giveChests(st) {
  let n = 0;
  st.chestsGiven = st.chestsGiven ?? 0;
  while (st.chestsGiven < Math.min(st.done, HALLS.length)) {
    const h = HALLS[st.chestsGiven];
    if (h.reward.chest) { addChest(h.reward.chest, `Hồi ${st.chestsGiven + 1} · sảnh ${h.house}`); n++; }
    st.chestsGiven++;
  }
  return n;
}

// Qua các sảnh đã đủ nhiệm vụ (lần lượt), phát quà
function finishHalls(st, out) {
  while (st.done < OPEN_HALLS && hallDone(st, st.done)) {
    const h = HALLS[st.done];
    const r = h.reward;
    if (r.ruby) addRuby(r.ruby);
    if (r.invites) st.invites += r.invites;
    st.done++;
    const chest = giveChests(st) > 0 ? CHEST_TYPES[r.chest].name : null;
    out.push({ type: 'hall', hall: st.done - 1, house: h.house, name: h.name, ruby: r.ruby, invites: r.invites, chest });
  }
}

// Ghi 1 trận vừa xong (cùng số liệu với prisonEvent.recordMatch)
export function recordGalaMatch(s) {
  const st = loadGala();
  const out = [];
  const progressed = [];
  st.streak = s.win ? (st.streak ?? 0) + 1 : 0;
  bumpDaily(st, 'play', 1, out);
  if (s.win) bumpDaily(st, 'win', 1, out);
  const cur = currentHall(st);
  if (cur >= 0) {
    for (const m of HALLS[cur].missions) {
      const before = galaMissionProgress(st, m);
      if (before >= m.target) continue;
      let after = m.mode === 'max' ? Math.max(before, m.value(s, st)) : before + Math.max(0, Math.round(m.gain(s) || 0));
      after = Math.min(m.target, after);
      st.progress[m.id] = after;
      if (after > before) progressed.push({ text: m.text, before, after, target: m.target });
    }
    finishHalls(st, out);
  }
  saveGala(st);
  return { rewards: out, progressed };
}

// Được đấu Thử Thách: sảnh đang mở & các sảnh đã xong (đấu lại cho vui)
export const galaTrialOpen = (st, i) => i >= 0 && i < OPEN_HALLS && i <= st.done;

export function completeGalaTrial(i, win) {
  const st = loadGala();
  const out = [];
  if (!galaTrialOpen(st, i)) return out;
  if (!win) {
    st.invites += GALA_TRIAL.loseInvites;
    out.push({ type: 'gala-trial', win: false, hall: i, invites: GALA_TRIAL.loseInvites });
    saveGala(st);
    return out;
  }
  st.trialsWon = [...new Set([...(st.trialsWon ?? []), i])];
  out.push({ type: 'gala-trial', win: true, hall: i, trial: GALA_TRIALS[i].name });
  if (i === st.done) {
    for (const m of HALLS[i].missions) st.progress[m.id] = m.target;
    finishHalls(st, out);
  }
  saveGala(st);
  return out;
}

// Trận cuối: mở khi xong cả 4 hồi; thắng lần đầu nhận danh hiệu (tướng Kirra phát khi ra mắt: st.finalWon)
export const galaFinalOpen = (st) => st.done >= HALLS.length;
export function completeGalaFinal(win) {
  const st = loadGala();
  const out = [];
  if (!galaFinalOpen(st)) return out;
  if (!win) {
    st.invites += GALA_FINAL.loseInvites;
    out.push({ type: 'gala-final', win: false, invites: GALA_FINAL.loseInvites });
  } else {
    const first = !st.finalWon;
    st.finalWon = true;
    const title = first && grantCosmetic(GALA_FINAL.title) ? COSMETICS[GALA_FINAL.title].name : null;
    const champ = grantChamp(GALA_FINAL.rewardChamp) ? GALA_FINAL.rewardChamp : null;
    out.push({ type: 'gala-final', win: true, first, title, champ });
  }
  saveGala(st);
  return out;
}

// Hồi vừa xong mà người chơi chưa xem trên bản đồ
export function takeNewHalls() {
  const st = loadGala();
  const from = st.seenDone ?? 0;
  st.seenDone = st.done;
  saveGala(st);
  return { from, to: st.done };
}

export function markGalaIntroSeen() {
  const st = loadGala();
  st.introSeen = true;
  saveGala(st);
}
