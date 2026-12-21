const express = require('express');
const router = express.Router();
const {
  startConversation,
  getMyConversations,
  getMessages,
} = require('../controllers/chatController');
const { protect } = require('../middleware/authMiddleware');

router.post('/start', protect, startConversation);
router.get('/conversations', protect, getMyConversations);
router.get('/messages/:conversationId', protect, getMessages);

module.exports = router;
