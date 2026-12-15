/**
 * socket.js — a single shared Socket.IO connection to the backend. The server
 * streams 'sim:snapshot' every tick and 'sim:network' once on connect.
 */
import { io } from 'socket.io-client';
import { SERVER_URL } from './config.js';

export const socket = io(SERVER_URL, {
  autoConnect: true,
  transports: ['websocket', 'polling'],
});
