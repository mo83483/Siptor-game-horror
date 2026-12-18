import { defineConfig } from 'vite';
// base './' so the built files load from the Android WebView
export default defineConfig({ base: './', build: { outDir: 'dist', chunkSizeWarningLimit: 1500 } });
