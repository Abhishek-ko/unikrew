const mongoose = require('mongoose');
const Post = require('../models/Post');
const User = require('../models/User');
const cloudinary = require('../config/cloudinary');
const { destroyCloudinaryUrls } = require('../utils/helpers');

const AUTHOR_SELECT = 'name avatar course year';

const populatePostComments = async (post) => {
  await post.populate([
    { path: 'comments.user', select: AUTHOR_SELECT },
    { path: 'comments.replies.user', select: AUTHOR_SELECT },
    { path: 'comments.replies.replyTo', select: 'name' },
  ]);
};

// POST /api/feed — Create a meme, photo, or short video post
exports.createPost = async (req, res) => {
  try {
    const caption = req.body.caption?.trim() || '';
    const files = req.files || [];

    if (!caption && files.length === 0) {
      return res.status(400).json({ message: 'Add a caption or upload a photo/video' });
    }

    let mediaUrls = [];
    let mediaType = 'NONE';

    if (files.length > 0) {
      const hasVideo = files.some((f) => f.mimetype.startsWith('video/'));
      const hasImage = files.some((f) => f.mimetype.startsWith('image/'));

      if (hasVideo && hasImage) {
        return res.status(400).json({
          message: 'Please upload either photos or a single video per post (not both).',
        });
      }
      if (hasVideo && files.length > 1) {
        return res.status(400).json({ message: 'Only 1 video is allowed per post.' });
      }

      mediaType = hasVideo ? 'VIDEO' : 'IMAGE';

      mediaUrls = await Promise.all(
        files.map(async (file) => {
          const base64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
          const uploadRes = await cloudinary.uploader.upload(base64, {
            folder: 'unikrew_feed',
            resource_type: 'auto',
          });
          return uploadRes.secure_url;
        })
      );
    }

    const post = await Post.create({
      caption,
      mediaUrl: mediaUrls[0] || '',
      mediaUrls,
      mediaType,
      author: req.user._id,
    });

    const populated = await post.populate('author', AUTHOR_SELECT);
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create post', error: error.message });
  }
};

// GET /api/feed?filter=latest|popular|photos|videos — Get campus feed posts
exports.getPosts = async (req, res) => {
  try {
    const { filter = 'latest' } = req.query;
    const query = {};
    if (filter === 'photos') query.mediaType = 'IMAGE';
    if (filter === 'videos') query.mediaType = 'VIDEO';

    let posts = await Post.find(query)
      .populate('author', AUTHOR_SELECT)
      .populate('comments.user', AUTHOR_SELECT)
      .populate('comments.replies.user', AUTHOR_SELECT)
      .populate('comments.replies.replyTo', 'name')
      .sort({ createdAt: -1 })
      .lean();

    if (filter === 'popular') {
      posts.sort(
        (a, b) =>
          (b.likes?.length || 0) +
          (b.comments?.length || 0) -
          ((a.likes?.length || 0) + (a.comments?.length || 0))
      );
    }

    res.json(posts);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load feed', error: error.message });
  }
};

// DELETE /api/feed/:id — Delete own post
exports.deletePost = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post id' });
    }
    const deleted = await Post.findOneAndDelete({
      _id: req.params.id,
      author: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Post not found or unauthorized' });

    await destroyCloudinaryUrls([deleted.mediaUrl, ...(deleted.mediaUrls || [])]);
    await User.updateMany({ savedPosts: deleted._id }, { $pull: { savedPosts: deleted._id } });

    res.json({ message: 'Post deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete post', error: error.message });
  }
};

// PATCH /api/feed/:id/like — Like or unlike a post
exports.toggleLike = async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const userId = req.user._id.toString();
    const alreadyLiked = post.likes.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      post.likes = post.likes.filter((id) => id.toString() !== userId);
    } else {
      post.likes.push(req.user._id);
    }

    await post.save();
    res.json({ likes: post.likes });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update like', error: error.message });
  }
};

// PATCH /api/feed/:id/save — Bookmark / unbookmark a post
exports.toggleSavePost = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post id' });
    }
    const post = await Post.findById(req.params.id).select('_id');
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const user = await User.findById(req.user._id);
    const idStr = post._id.toString();
    const exists = user.savedPosts.some((id) => id.toString() === idStr);

    if (exists) {
      user.savedPosts = user.savedPosts.filter((id) => id.toString() !== idStr);
    } else {
      user.savedPosts.push(post._id);
    }
    await user.save();

    res.json({ saved: !exists, savedPosts: user.savedPosts });
  } catch (error) {
    res.status(500).json({ message: 'Failed to save post', error: error.message });
  }
};

// POST /api/feed/:id/comment — Add a top-level comment
exports.addComment = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Comment cannot be empty' });

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    post.comments.push({ user: req.user._id, text: text.trim() });
    await post.save();

    await populatePostComments(post);
    res.status(201).json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to add comment', error: error.message });
  }
};

// DELETE /api/feed/:postId/comment/:commentId — Delete own comment (or post owner)
exports.deleteComment = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const myId = req.user._id.toString();
    if (comment.user.toString() !== myId && post.author.toString() !== myId) {
      return res.status(403).json({ message: 'Not authorized to delete this comment' });
    }

    comment.deleteOne();
    await post.save();
    await populatePostComments(post);
    res.json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete comment', error: error.message });
  }
};

// PATCH /api/feed/:postId/comment/:commentId/like — Like or unlike a comment
exports.toggleCommentLike = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const userId = req.user._id.toString();
    const alreadyLiked = comment.likes.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      comment.likes = comment.likes.filter((id) => id.toString() !== userId);
    } else {
      comment.likes.push(req.user._id);
    }

    await post.save();
    await populatePostComments(post);
    res.json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to like comment', error: error.message });
  }
};

// POST /api/feed/:postId/comment/:commentId/reply — Reply to a comment or another reply
exports.addCommentReply = async (req, res) => {
  try {
    const { text, replyToUserId } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Reply cannot be empty' });

    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const validReplyTo =
      replyToUserId && mongoose.Types.ObjectId.isValid(replyToUserId)
        ? replyToUserId
        : comment.user;

    comment.replies.push({
      user: req.user._id,
      replyTo: validReplyTo,
      text: text.trim(),
    });
    await post.save();

    await populatePostComments(post);
    res.status(201).json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to add reply', error: error.message });
  }
};

// DELETE /api/feed/:postId/comment/:commentId/reply/:replyId — Delete own reply
exports.deleteReply = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const reply = comment.replies.id(req.params.replyId);
    if (!reply) return res.status(404).json({ message: 'Reply not found' });

    const myId = req.user._id.toString();
    if (reply.user.toString() !== myId && post.author.toString() !== myId) {
      return res.status(403).json({ message: 'Not authorized to delete this reply' });
    }

    reply.deleteOne();
    await post.save();
    await populatePostComments(post);
    res.json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete reply', error: error.message });
  }
};

// PATCH /api/feed/:postId/comment/:commentId/reply/:replyId/like — Like or unlike a reply
exports.toggleReplyLike = async (req, res) => {
  try {
    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    const reply = comment.replies.id(req.params.replyId);
    if (!reply) return res.status(404).json({ message: 'Reply not found' });

    if (!Array.isArray(reply.likes)) reply.likes = [];

    const userId = req.user._id.toString();
    const alreadyLiked = reply.likes.some((id) => id.toString() === userId);

    if (alreadyLiked) {
      reply.likes = reply.likes.filter((id) => id.toString() !== userId);
    } else {
      reply.likes.push(req.user._id);
    }

    await post.save();
    await populatePostComments(post);
    res.json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to like reply', error: error.message });
  }
};
