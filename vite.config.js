import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = process.env.VITE_API_TARGET || 'http://localhost:5010';
const assetDetailPath = /^\/assets\/[a-f\d]{24}$/i;

const serveAssetDetailRoute = (server) => {
  server.middlewares.use((request, _response, next) => {
    if (request.method === 'GET' && assetDetailPath.test(request.url || '')) {
      request.url = '/index.html';
    }
    next();
  });
};

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{js,jsx}'],
    setupFiles: ['./src/test/setup.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/**/*.test.*', 'src/test/**', 'src/test-utils.jsx'],
      reportsDirectory: './coverage',
      reporter: ['text', 'lcov', 'json-summary'],
      thresholds: {
        branches: 80,
        functions: 80,
        lines: 80,
        statements: 80,
      },
    },
  },
  configureServer: serveAssetDetailRoute,
  configurePreviewServer: serveAssetDetailRoute,
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '^/api(?:/|$)': {
        target: apiTarget,
        changeOrigin: true,
      },
    },
  },
});
