import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import viteTsconfigPaths from 'vite-tsconfig-paths';

// https://vitejs.dev/config/
export default defineConfig({
  // The app is served at beta.apps.chatree.dev/soundlab/, and the dev server
  // uses the same path
  base: '/soundlab/',
  build: {
    outDir: 'build',
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          highcharts: ['highcharts', 'highcharts-react-official'],
          antd: ['antd', '@ant-design/icons'],
        },
      },
    },
  },
  plugins: [react(), viteTsconfigPaths()],
  server: {
    port: 3000,
    open: false,
  },
});
