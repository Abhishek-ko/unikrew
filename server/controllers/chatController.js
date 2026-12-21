const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

// POST /api/chat/start — Find or create a 1-on-1 chat for a listing
exports.startConversation = async (req, res) => {
  try {
    const { recipientId, listingId } = req.body;
    const myId = req.user._id;

    if (!recipientId) return res.status(400).json({ message: 'Recipient is required' });
    if (recipientId === myId.toString()) {
      return res.status(400).json({ message: 'You cannot chat with yourself' });
    }

    let conversation = await Conversation.findOne({
      participants: { $all: [myId, recipientId] },
      listing: listingId || null,
    })
      .populate('participants', 'name')
      .populate('listing', 'title price category image');

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [myId, recipientId],
        listing: listingId || null,
      });
      conversation = await conversation.populate('participants', 'name');
      await conversation.populate('listing', 'title price category image');
    }

    res.json(conversation);
  } catch (error) {
    res.status(500).json({ message: 'Failed to start chat', error: error.message });
  }
};

// GET /api/chat/conversations — Get all chats for the logged-in user
exports.getMyConversations = async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants: req.user._id })
      .populate('participants', 'name')
      .populate('listing', 'title price category image')
      .sort({ updatedAt: -1 });

    res.json(conversations);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load chats', error: error.message });
  }
};

// GET /api/chat/messages/:conversationId — Get message history
exports.getMessages = async (req, res) => {
  try {
    const messages = await Message.find({ conversationId: req.params.conversationId })
      .populate('sender', 'name')
      .sort({ createdAt: 1 });

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load messages', error: error.message });
  }
};
