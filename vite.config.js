import { defineConfig } from 'vite';

export default defineConfig({
  // Đường dẫn tương đối: chạy được cả ở gốc tên miền lẫn thư mục con (GitHub Pages: /life-arena/)
  base: './',
  // es2022: src/cloudSave.js dùng top-level await để kéo dữ liệu tài khoản về trước khi game chạy
  build: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } }
});
