import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Proxy API + Socket.IO to the backend during development so the client can use
// same-origin relative URLs ("/api", "/socket.io").
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
      '/socket.io': { target: 'http://localhost:5000', ws: true, changeOrigin: true },
    },
  },
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 1200 },
});
