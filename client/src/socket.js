import { io } from 'socket.io-client';

const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

const socket = io(API_BASE, {
  autoConnect: true,
});

export default socket;
