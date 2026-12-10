import { defineConfig } from 'vite';

export default defineConfig({
  // Đường dẫn tương đối: chạy được cả ở gốc tên miền lẫn thư mục con (GitHub Pages: /life-arena/)
  base: './',
  // es2022: src/cloudSave.js dùng top-level await để kéo dữ liệu tài khoản về trước khi game chạy
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        // Tách thư viện (three, supabase) ra file riêng: mỗi lần cập nhật game chỉ đổi file code game,
        // người chơi cũ không phải tải lại ~800 KB thư viện (trình duyệt còn giữ trong bộ nhớ đệm)
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three';
          if (id.includes('node_modules/@supabase')) return 'supabase';
        }
      }
    }
  },
  optimizeDeps: { esbuildOptions: { target: 'es2022' } }
});
