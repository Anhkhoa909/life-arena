import { RUBY, BOT_DIFFICULTY } from './skillConfig.js';

// ========================================================
// RUBY: tiền ngoài trận (mua skin / tướng... sau này), lưu localStorage trên máy người chơi.
// Mỗi máy tự cộng cho người chơi của mình khi trận kết thúc (chơi qua mạng: 2 máy cộng riêng).
// ========================================================
const KEY = 'lifeArena.ruby';

// Số Ruby nhận được sau 1 trận. online: trận với người chơi · diff: độ khó bot · win: thắng hay thua
export function rubyReward({ online = false, diff = 'normal', win = false }) {
  if (!win) return { amount: RUBY.lose, label: 'Thua trận' };
  if (online) return { amount: RUBY.winOnline, label: 'Thắng người chơi' };
  const amount = RUBY.winBot[diff] ?? RUBY.winBot.normal;
  return { amount, label: `Thắng bot ${BOT_DIFFICULTY[diff]?.label ?? ''}`.trim() };
}

export function getRuby() {
  try { return Math.max(0, Math.floor(Number(localStorage.getItem(KEY)) || 0)); } catch { return 0; }
}

// Cộng (hoặc trừ khi mua) Ruby, trả về số dư mới. Trình duyệt chặn lưu trữ thì chỉ trả số tính được.
export function addRuby(n) {
  const total = Math.max(0, getRuby() + Math.floor(n));
  try { localStorage.setItem(KEY, String(total)); } catch { /* bỏ qua */ }
  return total;
}
