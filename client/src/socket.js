import { io } from 'socket.io-client';
import { API_BASE } from './api';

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
