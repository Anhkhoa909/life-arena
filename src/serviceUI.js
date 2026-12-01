// ========================================================
// GIFTCODE & GÓP Ý (01/12/2026) - 2 nút trên thanh trên màn hình chính, cần đăng nhập.
//  - Giftcode: mã tạo trong bảng Supabase gift_codes, máy chủ kiểm tra (hàm redeem_gift_code),
//    mỗi tài khoản nhận 1 lần / mã. Mã LIFEQUEST (LQ-…) cũng nhập được ở đây (kiểm tra trên máy).
//  - Góp ý: gửi vào bảng feedback (hàm send_feedback).
// ========================================================
import { getAccount, onAccountChange, callServer } from './cloudSave.js';
import { addRuby } from './wallet.js';
import { grantSkin, SKINS } from './skins.js';
import { parseGiftCode } from './giftCode.js';
import { redeemGiftCode as redeemLifequest } from './prisonEvent.js';

const $ = (id) => document.getElementById(id);

const GIFT_ERR = {
  invalid: 'Mã không tồn tại hoặc đã bị tắt.',
  expired: 'Mã đã hết hạn.',
  used: 'Tài khoản này đã nhận quà của mã này rồi.',
  soldout: 'Mã đã hết lượt nhận.',
  login: 'Cần đăng nhập để nhận quà.',
  disabled: 'Chưa bật máy chủ.'
};
const FB_ERR = {
  empty: 'Viết vài dòng góp ý trước đã nhé.',
  long: 'Góp ý dài quá (tối đa 2000 ký tự).',
  spam: 'Bạn gửi hơi nhiều, đợi khoảng 10 phút rồi gửi tiếp nhé.',
  login: 'Cần đăng nhập để gửi góp ý.',
  disabled: 'Chưa bật máy chủ.'
};
const errText = (map, r) => map[r?.reason] || r?.message || 'Có lỗi, thử lại sau.';

// onRewards({ ruby, skins }): gọi sau khi nhận quà để màn hình chính cập nhật Ruby / trang phục
export function initServiceUI({ onRewards } = {}) {
  setupModal('gift', onRewards);
  setupModal('fb');
}

function setupModal(kind, onRewards) {
  const btn = $(`hs-${kind}-btn`), modal = $(`hs-${kind}`);
  if (!btn || !modal) return;
  const msg = $(`${kind}-msg`);
  let busy = false;
  const say = (text, ok = false) => { msg.textContent = text || ''; msg.classList.toggle('ok', ok); };
  const close = () => modal.classList.remove('show');

  function render(acc = getAccount()) {
    const inside = !!acc.email;
    $(`${kind}-form`).hidden = !inside;
    $(`${kind}-login`).hidden = inside;
    $(`${kind}-send`).hidden = !inside;
  }

  async function run(fn) {
    if (busy) return;
    busy = true; modal.classList.add('busy'); say('Đang gửi…', true);
    try { await fn(); } catch (e) { say(e?.message || String(e)); }
    finally { busy = false; modal.classList.remove('busy'); }
  }

  btn.addEventListener('click', () => { say(''); render(); modal.classList.add('show'); $(`${kind}-input`)?.focus(); });
  $(`${kind}-close`).addEventListener('click', close);
  $(`${kind}-login`).querySelector('button')?.addEventListener('click', () => { close(); $('hs-account-btn')?.click(); });

  const input = $(`${kind}-input`);
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // không cho phím gõ lọt xuống điều khiển game
    if (e.key === 'Escape') close();
    if (e.key === 'Enter' && (kind === 'gift' || e.ctrlKey)) $(`${kind}-send`).click();
  });

  if (kind === 'gift') {
    $('gift-send').addEventListener('click', () => {
      const code = input.value.trim();
      if (!code) { say('Nhập mã quà trước đã.'); return; }
      // Mã LIFEQUEST: kiểm tra ngay trên máy như trước
      if (parseGiftCode(code)) {
        const r = redeemLifequest(code);
        if (!r.ok) { say(r.reason); return; }
        say(`✓ ${r.fresh ? 'Đã nhận' : 'Bạn đã có sẵn'} skin ${SKINS[r.skin].name}!`, true);
        input.value = '';
        onRewards?.({ ruby: 0, skins: [r.skin] });
        return;
      }
      run(async () => {
        const r = await callServer('redeem_gift_code', { p_code: code });
        if (!r?.ok) { say(errText(GIFT_ERR, r)); return; }
        const got = [];
        if (r.ruby > 0) { addRuby(r.ruby); got.push(`${r.ruby.toLocaleString('vi-VN')} Ruby`); }
        const skins = (r.skins || []).filter(id => SKINS[id]);
        for (const id of skins) { grantSkin(id); got.push(`skin ${SKINS[id].name}`); }
        say(got.length ? `✓ Đã nhận: ${got.join(', ')}!` : '✓ Đã nhập mã.', true);
        input.value = '';
        onRewards?.({ ruby: r.ruby || 0, skins });
      });
    });
  } else {
    const kinds = modal.querySelectorAll('[data-fb-kind]');
    let fbKind = 'bug';
    kinds.forEach(b => b.addEventListener('click', () => {
      fbKind = b.dataset.fbKind;
      kinds.forEach(x => x.classList.toggle('selected', x === b));
    }));
    const count = $('fb-count');
    input.addEventListener('input', () => { count.textContent = `${input.value.length}/2000`; });
    $('fb-send').addEventListener('click', () => {
      const text = input.value.trim();
      if (!text) { say(FB_ERR.empty); return; }
      run(async () => {
        const info = `${location.pathname}${location.search} · ${window.innerWidth}x${window.innerHeight} · ${navigator.userAgent}`;
        const r = await callServer('send_feedback', { p_kind: fbKind, p_message: text, p_info: info });
        if (!r?.ok) { say(errText(FB_ERR, r)); return; }
        input.value = ''; count.textContent = '0/2000';
        say('✓ Đã gửi góp ý. Cảm ơn bạn!', true);
      });
    });
  }

  onAccountChange(render);
  render();
}
