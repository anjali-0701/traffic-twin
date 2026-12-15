import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// This runs the React website. The "proxy" line sends any request that starts
// with /api to our backend server on port 5000, so the website and server work
// together during development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:5000",
    },
  },
});
