import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The client talks to the backend at VITE_SERVER_URL (default http://localhost:5050)
// for both REST and Socket.IO. CORS is enabled on the server.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: false,
  },
});
