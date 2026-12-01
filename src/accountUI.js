// ========================================================
// GIAO DIỆN TÀI KHOẢN (màn hình chính): nút trên thanh trên + bảng đăng nhập / đăng ký / đăng xuất.
// ========================================================
import { getAccount, onAccountChange, signIn, signUp, signOut } from './cloudSave.js';

const $ = (id) => document.getElementById(id);

const STATUS_TEXT = {
  synced: '✓ Đã lưu lên mạng',
  saving: 'Đang lưu…',
  error: '⚠ Chưa lưu được',
  off: '',
  disabled: ''
};

export function initAccountUI() {
  const btn = $('hs-account-btn');
  const modal = $('hs-account');
  if (!btn || !modal) return;
  const email = $('ac-email'), pass = $('ac-pass'), msg = $('ac-msg');
  let busy = false;

  const say = (text, ok = false) => { msg.textContent = text || ''; msg.classList.toggle('ok', ok); };

  function render(acc = getAccount()) {
    const inside = !!acc.email;
    $('hs-account-label').textContent = inside ? 'Tài khoản' : 'Đăng nhập';
    btn.classList.toggle('ac-warn', acc.status === 'error');
    $('hs-settings-btn')?.classList.toggle('ac-warn', acc.status === 'error'); // nút Tài khoản nằm trong Cài đặt
    $('ac-title').textContent = inside ? 'Đã đăng nhập' : 'Đăng nhập';
    $('ac-out').hidden = inside;
    $('ac-in').hidden = !inside;
    $('ac-signin').hidden = inside || !acc.enabled;
    $('ac-signup').hidden = inside || !acc.enabled;
    $('ac-signout').hidden = !inside;
    $('ac-who').textContent = acc.email || '';
    const st = $('ac-status');
    st.textContent = STATUS_TEXT[acc.status] + (acc.status === 'error' && acc.message ? ` (${acc.message})` : '');
    st.classList.toggle('bad', acc.status === 'error');
    if (!acc.enabled) say('Chưa bật lưu trên mạng: thiếu VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.');
  }

  async function run(fn) {
    if (busy) return;
    busy = true;
    modal.classList.add('busy');
    say('Đang xử lý…', true);
    try {
      const r = await fn();
      if (r?.needConfirm) say('Đã gửi thư xác nhận. Mở email, bấm link trong thư rồi quay lại đăng nhập.', true);
      else if (r && !r.ok) say(r.error);
      // ok: trang tự tải lại
    } catch (e) {
      say(e?.message || String(e));
    } finally {
      busy = false;
      modal.classList.remove('busy');
    }
  }

  function readForm() {
    const e = email.value.trim(), p = pass.value;
    if (!e || !p) { say('Nhập email và mật khẩu.'); return null; }
    if (p.length < 6) { say('Mật khẩu tối thiểu 6 ký tự.'); return null; }
    return [e, p];
  }

  btn.addEventListener('click', () => { say(''); render(); modal.classList.add('show'); if (!getAccount().email) email.focus(); });
  $('ac-close').addEventListener('click', () => modal.classList.remove('show'));
  $('ac-signin').addEventListener('click', () => { const f = readForm(); if (f) run(() => signIn(...f)); });
  $('ac-signup').addEventListener('click', () => { const f = readForm(); if (f) run(() => signUp(...f)); });
  $('ac-signout').addEventListener('click', () => run(signOut));
  // Không cho phím gõ lọt xuống điều khiển game; Enter = đăng nhập, Esc = đóng
  for (const el of [email, pass]) el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') $('ac-signin').click();
    if (e.key === 'Escape') modal.classList.remove('show');
  });

  onAccountChange(render);
  render();
}
