const Post = require('../models/Post');
const cloudinary = require('../config/cloudinary');

// POST /api/feed — Create a meme, photo, or short video post
exports.createPost = async (req, res) => {
  try {
    const { caption } = req.body;

    if (!caption?.trim() && (!req.files || req.files.length === 0)) {
      return res.status(400).json({ message: 'Add a caption or upload a photo/video' });
    }

    let mediaUrls = [];
    let mediaType = 'NONE';

    if (req.files && req.files.length > 0) {
      const isVideo = req.files[0].mimetype.startsWith('video/');
      mediaType = isVideo ? 'VIDEO' : 'IMAGE';

      mediaUrls = await Promise.all(
        req.files.map(async (file) => {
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
      caption: caption || '',
      mediaUrl: mediaUrls[0] || '',
      mediaUrls,
      mediaType,
      author: req.user._id,
    });

    const populated = await post.populate('author', 'name');
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create post', error: error.message });
  }
};


// GET /api/feed — Get campus feed posts
exports.getPosts = async (req, res) => {
  try {
    const posts = await Post.find()
      .populate('author', 'name avatar')
      .populate('comments.user', 'name avatar')
      .populate('comments.replies.user', 'name avatar')
      .sort({ createdAt: -1 });

    res.json(posts);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load feed', error: error.message });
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

// POST /api/feed/:id/comment — Add a comment
exports.addComment = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Comment cannot be empty' });

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    post.comments.push({ user: req.user._id, text: text.trim() });
    await post.save();

    await post.populate('comments.user', 'name');
    await post.populate('comments.replies.user', 'name');
    res.status(201).json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to add comment', error: error.message });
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
    await post.populate('comments.user', 'name');
    await post.populate('comments.replies.user', 'name');
    res.json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to like comment', error: error.message });
  }
};

// POST /api/feed/:postId/comment/:commentId/reply — Reply to a comment
exports.addCommentReply = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Reply cannot be empty' });

    const post = await Post.findById(req.params.postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    comment.replies.push({ user: req.user._id, text: text.trim() });
    await post.save();

    await post.populate('comments.user', 'name');
    await post.populate('comments.replies.user', 'name');
    res.status(201).json({ comments: post.comments });
  } catch (error) {
    res.status(500).json({ message: 'Failed to add reply', error: error.message });
  }
};

