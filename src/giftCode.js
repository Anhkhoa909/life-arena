// ========================================================
// MÃ QUÀ TẶNG CHÉO LIFEQUEST × LIFE ARENA (sự kiện Ngục Linh Hồn, đợt 3)
// Không cần máy chủ: mã tự kiểm tra được bằng cùng 1 công thức ở cả 2 game.
// File này KHÔNG phụ thuộc gì - chép nguyên sang LIFEQUEST là dùng được.
//
// Dạng mã: LQ-GXXX-XCCC hoặc LA-AXXX-XCCC (không phân biệt hoa thường, bỏ qua dấu gạch / khoảng trắng)
//   - Chữ đầu của thân mã = loại quà:
//       G: LIFEQUEST tặng Life Arena (xong Chương 2)      -> skin Oriaris Gusest · Kỵ Sĩ 20 Tuổi
//       A: Life Arena tặng LIFEQUEST (giải phóng Aris)    -> trang phục Shine Emperor Aris bên LIFEQUEST
//   - 4 ký tự ngẫu nhiên + 3 ký tự kiểm tra (băm FNV-1a của MUỐI + loại + phần ngẫu nhiên).
//   - Bảng chữ 32 ký tự, bỏ I, O, 0, 1 cho khỏi nhầm.
// Lưu ý: không có máy chủ nên không chặn được việc 1 mã dùng trên nhiều máy (mỗi máy chỉ nhận 1 lần).
// ========================================================

export const GIFT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SALT = 'Oriaris|Aris|Gusest|Vocalt|1127';

export const GIFT_TYPES = {
  G: { prefix: 'LQ', from: 'LIFEQUEST', to: 'Life Arena', what: 'skin Oriaris Gusest · Kỵ Sĩ 20 Tuổi' },
  A: { prefix: 'LA', from: 'Life Arena', to: 'LIFEQUEST', what: 'trang phục Shine Emperor Aris' }
};

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function checksum(type, rand) {
  let h = fnv1a(SALT + type + rand);
  let s = '';
  for (let i = 0; i < 3; i++) { s += GIFT_ALPHABET[h & 31]; h >>>= 5; }
  return s;
}

function randomPart(n = 4) {
  let s = '';
  for (let i = 0; i < n; i++) s += GIFT_ALPHABET[Math.floor(Math.random() * GIFT_ALPHABET.length)];
  return s;
}

// Tạo mã. rand: 4 ký tự (để trống thì ngẫu nhiên)
export function makeGiftCode(type, rand = randomPart()) {
  if (!GIFT_TYPES[type]) throw new Error('Loại quà không hợp lệ: ' + type);
  rand = String(rand).toUpperCase();
  const body = type + rand + checksum(type, rand);
  return `${GIFT_TYPES[type].prefix}-${body.slice(0, 4)}-${body.slice(4)}`;
}

// Đọc & kiểm tra mã. Trả về { type, code } (code dạng chuẩn) hoặc null nếu sai.
export function parseGiftCode(input) {
  let s = String(input ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 10 && (s.startsWith('LQ') || s.startsWith('LA'))) s = s.slice(2);
  if (s.length !== 8) return null;
  for (const ch of s) if (!GIFT_ALPHABET.includes(ch)) return null;
  const type = s[0], rand = s.slice(1, 5), chk = s.slice(5);
  if (!GIFT_TYPES[type] || checksum(type, rand) !== chk) return null;
  return { type, code: makeGiftCode(type, rand) };
}
