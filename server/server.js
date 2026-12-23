const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const multer = require('multer');
const connectDB = require('./config/db');
const Message = require('./models/Message');
const Conversation = require('./models/Conversation');

dotenv.config();
connectDB();

const app = express();
const server = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((raw) => {
    let val = raw.trim();
    const mdMatch = val.match(/\((https?:\/\/[^)\s]+)\)/);
    if (mdMatch) val = mdMatch[1];
    return val.replace(/^['"`\[\s]+|['"`\]\s]+$/g, '').replace(/\/$/, '');
  })
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    const cleanOrigin = origin.replace(/\/$/, '');
    if (allowedOrigins.includes(cleanOrigin)) {
      return callback(null, true);
    }
    console.warn(`CORS blocked origin: ${origin} (allowed: ${allowedOrigins.join(', ')})`);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
};

const io = new Server(server, { cors: corsOptions });

app.use(cors(corsOptions));
app.use(express.json({ limit: '1mb' }));

// Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', app: 'UniKrew API is running' });
});
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/listings', require('./routes/listingRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));
app.use('/api/study', require('./routes/studyRoutes'));
app.use('/api/feed', require('./routes/feedRoutes'));
app.use('/api/profile', require('./routes/profileRoutes'));

// Global error handler (Multer limits, invalid MIME, CastError, CORS)
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'File is too large for upload' });
    }
    if (err.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ message: 'Too many files selected (max 10)' });
    }
    return res.status(400).json({ message: err.message });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource identifier' });
  }
  if (err.message === 'Not allowed by CORS') {
    return res.status(403).json({ message: 'Origin not allowed' });
  }
  console.error('Server error:', err.message);
  return res.status(400).json({ message: err.message || 'Request failed' });
});

// Authenticate Socket.io connections using JWT
io.use((socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) return next(new Error('Authentication required'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id.toString();
    return next();
  } catch {
    return next(new Error('Invalid token'));
  }
});

// Real-Time Socket.io Events
io.on('connection', (socket) => {
  const myId = socket.userId;

  // Automatically join authenticated user's personal room for notifications
  socket.join(myId);

  socket.on('join_room', async (conversationId) => {
    try {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) return;
      const conv = await Conversation.findById(conversationId).select('participants');
      if (!conv) return;
      const isMember = conv.participants.some((p) => p.toString() === myId);
      if (!isMember) return;
      socket.join(conversationId);
    } catch (err) {
      console.error('Socket join_room error:', err.message);
    }
  });

  socket.on('typing', ({ conversationId }) => {
    if (mongoose.Types.ObjectId.isValid(conversationId)) {
      socket.to(conversationId).emit('user_typing', { conversationId, userId: myId });
    }
  });

  socket.on('stop_typing', ({ conversationId }) => {
    if (mongoose.Types.ObjectId.isValid(conversationId)) {
      socket.to(conversationId).emit('user_stop_typing', { conversationId, userId: myId });
    }
  });

  socket.on('send_message', async ({ conversationId, text }, ack) => {
    try {
      const cleanText = typeof text === 'string' ? text.trim() : '';
      if (!cleanText || cleanText.length > 2000) return;
      if (!mongoose.Types.ObjectId.isValid(conversationId)) return;

      const conv = await Conversation.findById(conversationId);
      if (!conv) return;
      const isMember = conv.participants.some((p) => p.toString() === myId);
      if (!isMember) return;

      const msg = await Message.create({
        conversationId,
        sender: myId,
        text: cleanText,
      });
      const populated = await msg.populate('sender', 'name avatar');

      conv.lastMessage = cleanText;
      conv.lastSender = myId;
      conv.updatedAt = new Date();

      // Increment unread count for recipients
      conv.participants.forEach((participantId) => {
        const pid = participantId.toString();
        if (pid !== myId) {
          const prev = conv.unreadCounts?.get(pid) || 0;
          conv.unreadCounts.set(pid, prev + 1);
        }
      });
      await conv.save();

      io.to(conversationId).emit('receive_message', populated);

      conv.participants.forEach((participantId) => {
        const pid = participantId.toString();
        if (pid !== myId) {
          io.to(pid).emit('new_notification', {
            conversationId,
            message: populated,
          });
        }
      });

      if (typeof ack === 'function') ack({ ok: true, message: populated });
    } catch (err) {
      console.error('Socket message error:', err.message);
      if (typeof ack === 'function') ack({ ok: false });
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`UniKrew server running on port ${PORT}`);
});
