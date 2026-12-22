const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const Message = require('./models/Message');
const Conversation = require('./models/Conversation');

dotenv.config();
connectDB();

const app = express();
const server = http.createServer(app);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((url) => url.trim().replace(/\/$/, ''))
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser tools like Postman (no Origin header)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
};

  const io = new Server(server, { cors: corsOptions });

app.use(cors(corsOptions));
app.use(express.json());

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

  // Real-Time Socket.io Events
io.on('connection', (socket) => {
  // 1. Personal room for unread notifications
  socket.on('join_user', (userId) => {
    if (userId) socket.join(userId);
  });

  // 2. Specific chat room
  socket.on('join_room', (conversationId) => {
    socket.join(conversationId);
  });

  socket.on('send_message', async ({ conversationId, senderId, text }) => {
    try {
      const msg = await Message.create({ conversationId, sender: senderId, text });
      const populated = await msg.populate('sender', 'name');

      const conv = await Conversation.findByIdAndUpdate(
        conversationId,
        { lastMessage: text, updatedAt: Date.now() },
        { new: true }
      );

      // Send message to anyone currently inside the chat room
      io.to(conversationId).emit('receive_message', populated);

      // Ping the other participant's personal room for the red dot alert
      if (conv?.participants) {
        conv.participants.forEach((participantId) => {
          if (participantId.toString() !== senderId.toString()) {
            io.to(participantId.toString()).emit('new_notification', populated);
          }
        });
      }
    } catch (err) {
      console.error('Socket message error:', err.message);
    }
  });
  });
  
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`UniKrew server running on port ${PORT}`);
});
