import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    outDir: 'dist',
    // 코드 스플리팅: 벤더 번들 분리로 초기 로딩 최소화 (5-5)
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      // vite dev 중 API 호출은 wrangler pages dev(8788)로 프록시
      '/api': 'http://127.0.0.1:8788',
    },
  },
});
