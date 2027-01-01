import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.VITE_BASE_URL || '/ziwei/',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/iztro')) return 'vendor-iztro';
          if (id.includes('node_modules/chart.js')) return 'vendor-chartjs';
          if (id.includes('node_modules/html2canvas')) return 'vendor-html2canvas';
          if (id.includes('/js/knowledge-base.js') || id.includes('\\js\\knowledge-base.js')) return 'knowledge-base';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
});
