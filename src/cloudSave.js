// ========================================================
// TÀI KHOẢN & LƯU TRÊN MẠNG (30/11/2026): đăng nhập email + mật khẩu qua Supabase.
// Game vẫn đọc/ghi localStorage như cũ; module này soi mọi lần ghi khoá 'lifeArena.*'
// rồi đẩy cả bộ dữ liệu lên bảng `saves` (1 dòng / tài khoản, cột data = JSON).
//  - Mở trang khi đã đăng nhập: kéo dữ liệu trên mạng về TRƯỚC khi main.js chạy (top-level await),
//    trừ khi máy còn thay đổi chưa đẩy lên (__dirty) thì đẩy máy lên.
//  - Lần đầu đăng nhập tài khoản chưa có dữ liệu: dữ liệu đang có trên máy được đưa lên tài khoản.
//  - Đăng xuất: xoá dữ liệu trên máy (đã nằm trên mạng) để người sau dùng máy không thấy.
// Chưa đặt VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY thì tắt hẳn, game chạy như trước.
// ========================================================
import { createClient } from '@supabase/supabase-js';
import { FREE_ALL } from './devFree.js';

const SB_URL = import.meta.env.VITE_SUPABASE_URL;
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
// localhost chế độ mở hết (devFree.js): tắt hẳn đồng bộ để không ghi đồ ảo lên tài khoản thật
export const cloudEnabled = !!(SB_URL && SB_KEY) && !FREE_ALL;
const supabase = cloudEnabled ? createClient(SB_URL, SB_KEY) : null;

const PREFIX = 'lifeArena.';
const META_UID = 'lifeArena.__uid';     // tài khoản mà dữ liệu trên máy đang thuộc về
const META_DIRTY = 'lifeArena.__dirty'; // '1' = có thay đổi chưa đẩy lên mạng
// Cài đặt theo từng máy, không mang sang máy khác
const LOCAL_ONLY = new Set(['lifeArena.device', 'lifeArena.quality']);
const isSynced = (k) => typeof k === 'string' && k.startsWith(PREFIX) && !k.startsWith('lifeArena.__') && !LOCAL_ONLY.has(k);

const rawSet = Storage.prototype.setItem;
const rawRemove = Storage.prototype.removeItem;
const store = (() => { try { return window.localStorage; } catch { return null; } })();
const lsGet = (k) => { try { return store?.getItem(k) ?? null; } catch { return null; } };
const lsSet = (k, v) => { try { rawSet.call(store, k, v); } catch { /* bỏ qua */ } };
const lsDel = (k) => { try { rawRemove.call(store, k); } catch { /* bỏ qua */ } };

function snapshot() {
  const d = {};
  if (!store) return d;
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (isSynced(k)) d[k] = store.getItem(k);
  }
  return d;
}
function applySnapshot(data) {
  for (const k of Object.keys(snapshot())) lsDel(k);
  for (const [k, v] of Object.entries(data || {})) if (isSynced(k) && typeof v === 'string') lsSet(k, v);
}

// --- Trạng thái để giao diện hiển thị ---
let session = null;
let status = cloudEnabled ? 'off' : 'disabled'; // disabled | off | synced | saving | error
let statusMsg = '';
const listeners = new Set();
function setStatus(s, msg = '') {
  status = s; statusMsg = msg;
  for (const fn of listeners) fn(getAccount());
}
export function getAccount() {
  return { enabled: cloudEnabled, email: session?.user?.email ?? null, status, message: statusMsg };
}
export function onAccountChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

// Gọi hàm trên Supabase (giftcode, góp ý). Trả về dữ liệu hàm trả, hoặc { ok:false, reason } khi lỗi
export async function callServer(fn, args) {
  if (!cloudEnabled) return { ok: false, reason: 'disabled' };
  if (!session) return { ok: false, reason: 'login' };
  try {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) return { ok: false, reason: 'error', message: viError(error) };
    return data ?? { ok: false, reason: 'error' };
  } catch (e) {
    return { ok: false, reason: 'error', message: viError(e) };
  }
}

// --- Đẩy dữ liệu lên ---
let pushTimer = null;
let retryTimer = null;
let ready = false; // đã khớp với dữ liệu trên mạng; chưa khớp thì không đẩy (tránh ghi đè bản trên mạng)
function markDirty() {
  lsSet(META_DIRTY, '1');
  if (!session || !ready) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(push, 1000);
  setStatus('saving');
}
async function push() {
  if (!session) return false;
  clearTimeout(pushTimer); pushTimer = null;
  clearTimeout(retryTimer); retryTimer = null;
  lsDel(META_DIRTY); // xoá trước: có thay đổi mới trong lúc gửi thì nó tự bật lại
  const { error } = await supabase.from('saves').upsert({
    user_id: session.user.id, data: snapshot(), updated_at: new Date().toISOString()
  });
  if (error) {
    lsSet(META_DIRTY, '1');
    setStatus('error', error.message);
    retryTimer = setTimeout(push, 10000);
    return false;
  }
  if (!lsGet(META_DIRTY)) setStatus('synced');
  return true;
}

// Rời trang (chuyển chế độ = tải lại trang) mà còn thay đổi chưa đẩy: gửi nốt bằng fetch keepalive.
// Không chắc thành công nên giữ cờ __dirty, lần mở trang sau sẽ đẩy lại.
function flushOnLeave() {
  if (!session || !ready || !lsGet(META_DIRTY)) return;
  try {
    fetch(`${SB_URL}/rest/v1/saves?on_conflict=user_id`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: SB_KEY,
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({ user_id: session.user.id, data: snapshot(), updated_at: new Date().toISOString() })
    }).catch(() => {});
  } catch { /* bỏ qua */ }
}

// Khớp dữ liệu máy với tài khoản đang đăng nhập
// isLate(): khởi động đã hết giờ chờ, game đang chạy → không ghi đè dữ liệu máy nữa
async function reconcile(isLate = () => false) {
  const uid = session.user.id;
  const localUid = lsGet(META_UID);
  if (localUid === uid && lsGet(META_DIRTY)) { ready = true; await push(); return; }
  const { data: row, error } = await supabase.from('saves').select('data').eq('user_id', uid).maybeSingle();
  if (isLate()) return;
  if (error) { setStatus('error', error.message); return; }
  ready = true;
  if (row) {
    applySnapshot(row.data);
    lsSet(META_UID, uid);
    lsDel(META_DIRTY);
    setStatus('synced');
    return;
  }
  // Tài khoản chưa có dữ liệu: mang dữ liệu máy lên, trừ khi đó là dữ liệu của tài khoản khác
  if (localUid && localUid !== uid) applySnapshot({});
  lsSet(META_UID, uid);
  await push();
}

const withTimeout = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r(null), ms))]);

// --- Đăng nhập / đăng ký / đăng xuất ---
const ERRORS = [
  [/invalid login credentials/i, 'Sai email hoặc mật khẩu.'],
  [/already registered|already exists/i, 'Email này đã có tài khoản, hãy đăng nhập.'],
  [/email not confirmed/i, 'Email chưa xác nhận. Mở thư Supabase gửi và bấm link xác nhận trước.'],
  [/password should be at least|weak password/i, 'Mật khẩu tối thiểu 6 ký tự.'],
  [/invalid email|unable to validate email/i, 'Email không hợp lệ.'],
  [/rate limit|too many/i, 'Thử quá nhiều lần, đợi một lúc rồi thử lại.'],
  [/failed to fetch|network/i, 'Không kết nối được máy chủ. Kiểm tra mạng.']
];
const viError = (e) => {
  const m = e?.message || String(e);
  return ERRORS.find(([re]) => re.test(m))?.[1] ?? m;
};

export async function signIn(email, password) {
  if (!cloudEnabled) return { ok: false, error: 'Chưa cấu hình máy chủ.' };
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: viError(error) };
  session = data.session;
  await reconcile();
  location.reload();
  return { ok: true };
}

export async function signUp(email, password) {
  if (!cloudEnabled) return { ok: false, error: 'Chưa cấu hình máy chủ.' };
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(), password,
    options: { emailRedirectTo: location.origin + location.pathname }
  });
  if (error) return { ok: false, error: viError(error) };
  // Supabase trả user không có identities = email đã đăng ký (khi bật xác nhận email)
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: 'Email này đã có tài khoản, hãy đăng nhập.' };
  }
  if (data.session) { // dự án tắt xác nhận email: vào luôn
    session = data.session;
    await reconcile();
    location.reload();
    return { ok: true };
  }
  return { ok: true, needConfirm: true };
}

export async function signOut() {
  if (!session) return { ok: true };
  if (ready && lsGet(META_DIRTY) && !(await push())) {
    return { ok: false, error: 'Chưa lưu được lên mạng nên chưa đăng xuất (tránh mất dữ liệu). Kiểm tra mạng rồi thử lại.' };
  }
  await supabase.auth.signOut();
  session = null;
  applySnapshot({});
  lsDel(META_UID);
  lsDel(META_DIRTY);
  location.reload();
  return { ok: true };
}

// --- Khởi động: chạy trước main.js nhờ top-level await ---
if (cloudEnabled && store) {
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === store && isSynced(k)) markDirty();
  };
  Storage.prototype.removeItem = function (k) {
    rawRemove.call(this, k);
    if (this === store && isSynced(k)) markDirty();
  };
  window.addEventListener('pagehide', flushOnLeave);

  try {
    const res = await withTimeout(supabase.auth.getSession(), 4000);
    session = res?.data?.session ?? null;
    if (session) {
      // Mạng chậm thì không giữ game chờ quá 4s; dữ liệu máy vẫn dùng được
      let late = false;
      const done = await withTimeout(reconcile(() => late).then(() => true), 4000);
      if (!done) { late = true; setStatus('error', 'Máy chủ phản hồi chậm, chưa đồng bộ. Tải lại trang để thử lại.'); }
    }
  } catch (e) {
    setStatus('error', viError(e));
  }
  supabase.auth.onAuthStateChange((event, s) => {
    if (event === 'SIGNED_OUT') { session = null; setStatus('off'); return; }
    if (s) session = s; // làm mới token
  });
}
