import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 1200
  },
  plugins: [
    {
      name: 'strip-dev-importmap-on-build',
      apply: 'build',
      transformIndexHtml(html) {
        return html.replace(/<script type="importmap">[\s\S]*?<\/script>/i, '');
      }
    }
  ]
});
