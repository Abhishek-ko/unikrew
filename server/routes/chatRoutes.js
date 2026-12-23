const express = require('express');
const router = express.Router();
const {
  startConversation,
  getMyConversations,
  getMessages,
  markConversationRead,
} = require('../controllers/chatController');
const { protect } = require('../middleware/authMiddleware');

router.post('/start', protect, startConversation);
router.get('/conversations', protect, getMyConversations);
router.get('/messages/:conversationId', protect, getMessages);
router.patch('/conversations/:conversationId/read', protect, markConversationRead);

module.exports = router;
