import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 5317,
    strictPort: true,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  // polyfill は、対象の Safari では動かないうえ、Vite のコードを配布物に入れる
  build: { target: 'safari18', modulePreload: { polyfill: false } },
  test: { include: ['{src,scripts}/**/*.test.ts'] },
});
