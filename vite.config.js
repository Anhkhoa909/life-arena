import { defineConfig } from 'vite';

export default defineConfig({
  // es2022: src/cloudSave.js dùng top-level await để kéo dữ liệu tài khoản về trước khi game chạy
  build: { target: 'es2022' },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } }
});
