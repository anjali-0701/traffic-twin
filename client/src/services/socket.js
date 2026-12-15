import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (!socket) {
    // dev: connect to the same origin (Vite proxies to the local backend).
    // production (Vercel): VITE_API_URL points at the deployed backend (Render).
    const url = import.meta.env.VITE_API_URL || '/';
    socket = io(url, { transports: ['websocket', 'polling'], autoConnect: true });
  }
  return socket;
}

export default getSocket;
