// ========================================================
// CHẾ ĐỘ CHƠI THỬ TRÊN LOCALHOST (người dùng, 11/12/2026)
// Chỉ bật khi chạy `npm run dev` (import.meta.env.DEV): mở hết tướng, skin, đồ trang trí, Ruby vô hạn.
// Bản build (GitHub Pages) luôn tắt. Trong chế độ này cloudSave tắt hẳn đồng bộ -> tài khoản thật không bị ghi đè.
// Muốn chơi như bản thật trên localhost: thêm ?real vào địa chỉ.
// ========================================================
const isDev = (() => { try { return !!import.meta.env?.DEV; } catch { return false; } })();
const hasReal = (() => { try { return new URLSearchParams(window.location.search).has('real'); } catch { return true; } })();

export const FREE_ALL = isDev && !hasReal;
export const FREE_RUBY = 999999;
