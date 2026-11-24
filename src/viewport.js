// ========================================================
// MÀN HÌNH ẢO
// Điện thoại cầm dọc mà không khoá được xoay ngang (VD: iPhone) -> cả game xoay 90° bằng CSS
// (class `force-landscape` trên body). Khi đó:
//   - kích thước vẽ (w, h) là kích thước NẰM NGANG (đổi chỗ rộng / cao)
//   - toạ độ chạm trên màn hình phải đổi sang toạ độ trong game (toLocal)
// Mọi chỗ cần kích thước màn hình (renderer, thanh máu, số sát thương, joystick) đọc từ đây.
// ========================================================

export const viewport = {
  rotated: false,

  get w() { return this.rotated ? window.innerHeight : window.innerWidth; },
  get h() { return this.rotated ? window.innerWidth : window.innerHeight; },

  // Toạ độ màn hình (clientX/Y, getBoundingClientRect) -> toạ độ trong game.
  // CSS xoay: rotate(90deg) translateY(-100%)  =>  màn hình (X, Y) = (H - y, x)
  toLocal(x, y) {
    return this.rotated ? { x: y, y: window.innerWidth - x } : { x, y };
  },

  // Tâm của một phần tử (đã xoay hay chưa) trong toạ độ game
  centerOf(el) {
    const r = el.getBoundingClientRect();
    return this.toLocal(r.left + r.width / 2, r.top + r.height / 2);
  },

  // Gọi khi đổi thiết bị / xoay máy / đổi kích thước cửa sổ
  update(isMobile) {
    this.rotated = !!isMobile && window.innerHeight > window.innerWidth;
    const b = document.body;
    b.classList.toggle('force-landscape', this.rotated);
    b.style.setProperty('--app-w', `${this.w}px`);
    b.style.setProperty('--app-h', `${this.h}px`);
  }
};

// Thử bật toàn màn hình + khoá xoay ngang (Android Chrome hỗ trợ; iPhone không -> dùng xoay CSS)
let triedLock = false;
export function tryLockLandscape() {
  if (triedLock || !(navigator.maxTouchPoints > 0)) return;
  triedLock = true;
  const el = document.documentElement;
  const fs = el.requestFullscreen?.({ navigationUI: 'hide' }) ?? el.webkitRequestFullscreen?.();
  Promise.resolve(fs)
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => { /* không hỗ trợ: giữ xoay bằng CSS */ });
}
