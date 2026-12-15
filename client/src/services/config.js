// Where the backend lives (REST + Socket.IO). Override with VITE_SERVER_URL.
export const SERVER_URL =
  import.meta.env.VITE_SERVER_URL || 'http://localhost:5050';
export const API_URL = `${SERVER_URL}/api`;
