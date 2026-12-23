import { io } from 'socket.io-client';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

const socket = io(API_BASE, {
  autoConnect: false,
  auth: (cb) => {
    cb({ token: localStorage.getItem('unikrew_token') || '' });
  },
});

export function connectSocket() {
  const token = localStorage.getItem('unikrew_token');
  if (!token) return;
  socket.auth = { token };
  if (!socket.connected) {
    socket.connect();
  }
}

export function disconnectSocket() {
  if (socket.connected) {
    socket.disconnect();
  }
}

export default socket;
