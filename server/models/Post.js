const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    caption: { type: String, trim: true, default: '' },
    mediaUrl: { type: String, default: '' },
    mediaUrls: [{ type: String }],
    mediaType: {
      type: String,
      enum: ['IMAGE', 'VIDEO', 'NONE'],
      default: 'NONE',
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
        comments: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        text: { type: String, required: true, trim: true },
        likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
                replies: [
          {
            user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
            replyTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
            text: { type: String, required: true, trim: true },
            likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
            createdAt: { type: Date, default: Date.now },
          },
        ],

        createdAt: { type: Date, default: Date.now },
      },
    ],

  },
  { timestamps: true }
);

module.exports = mongoose.model('Post', postSchema);
