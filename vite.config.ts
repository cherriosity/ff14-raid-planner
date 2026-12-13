import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 相對路徑，未來可由 OverlayPlugin 以本機檔案或任意路徑載入
  base: './',
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
