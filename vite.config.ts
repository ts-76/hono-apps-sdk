import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

const projectDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  server: {
    allowedHosts: [
      ".trycloudflare.com",
      ".tspics.uk",
      ".oaiusercontent.com"
    ]
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    emptyOutDir: true,
    manifest: 'manifest.json',
    sourcemap: true,
    cssCodeSplit: true,
    rollupOptions: {
      input: {
        'todo-widget': resolve(projectDir, 'src/widget/main.tsx')
      },
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name][extname]',
        format: 'iife',
        inlineDynamicImports: true,
        name: 'TodoWidgetBundle'
      }
    }
  }
});
