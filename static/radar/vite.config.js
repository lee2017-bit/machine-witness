import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Forge serves Custom UI from a sub-path, so assets must be relative.
export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: {
    alias: { '@domain': path.resolve(__dirname, '../../src/domain') },
  },
  server: { fs: { allow: [path.resolve(__dirname, '../..')] } },
  build: { outDir: 'build', emptyOutDir: true, sourcemap: false },
});
