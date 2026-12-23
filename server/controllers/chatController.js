const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');

const PARTICIPANT_SELECT = 'name avatar course year';

// POST /api/chat/start — Find or create a 1-on-1 chat (optionally for a listing)
exports.startConversation = async (req, res) => {
  try {
    const { recipientId, listingId } = req.body;
    const myId = req.user._id;

    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ message: 'Valid recipient is required' });
    }
    if (recipientId.toString() === myId.toString()) {
      return res.status(400).json({ message: 'You cannot chat with yourself' });
    }
    if (listingId && !mongoose.Types.ObjectId.isValid(listingId)) {
      return res.status(400).json({ message: 'Invalid listing id' });
    }

    const recipient = await User.findById(recipientId).select('_id');
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }

    const query = {
      participants: { $all: [myId, recipientId] },
      listing: listingId || null,
    };

    let conversation = await Conversation.findOne(query)
      .populate('participants', PARTICIPANT_SELECT)
      .populate('listing', 'title price category image status');

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [myId, recipientId],
        listing: listingId || null,
      });
      await conversation.populate([
        { path: 'participants', select: PARTICIPANT_SELECT },
        { path: 'listing', select: 'title price category image status' },
      ]);
    }

    res.json(conversation);
  } catch (error) {
    res.status(500).json({ message: 'Failed to start chat', error: error.message });
  }
};

// GET /api/chat/conversations — Get all chats for the logged-in user
exports.getMyConversations = async (req, res) => {
  try {
    const myId = req.user._id.toString();
    const conversations = await Conversation.find({ participants: req.user._id })
      .populate('participants', PARTICIPANT_SELECT)
      .populate('listing', 'title price category image status')
      .sort({ updatedAt: -1 })
      .lean();

    const formatted = conversations.map((c) => {
      const unreadCounts = c.unreadCounts || {};
      const unread =
        unreadCounts instanceof Map
          ? unreadCounts.get(myId) || 0
          : Number(unreadCounts[myId]) || 0;
      return { ...c, unreadCount: unread };
    });

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load chats', error: error.message });
  }
};

// GET /api/chat/messages/:conversationId — Get message history (participants only)
exports.getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: 'Invalid conversation id' });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    const isParticipant = conversation.participants.some(
      (id) => id.toString() === req.user._id.toString()
    );
    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to view this conversation' });
    }

    const messages = await Message.find({ conversationId })
      .populate('sender', 'name avatar')
      .sort({ createdAt: 1 });

    // Mark as read for current user
    conversation.unreadCounts.set(req.user._id.toString(), 0);
    await conversation.save();

    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load messages', error: error.message });
  }
};

// PATCH /api/chat/conversations/:conversationId/read — Reset unread count for current user
exports.markConversationRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: 'Invalid conversation id' });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    const isParticipant = conversation.participants.some(
      (id) => id.toString() === req.user._id.toString()
    );
    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    conversation.unreadCounts.set(req.user._id.toString(), 0);
    await conversation.save();

    res.json({ unreadCount: 0 });
  } catch (error) {
    res.status(500).json({ message: 'Failed to mark read', error: error.message });
  }
};
