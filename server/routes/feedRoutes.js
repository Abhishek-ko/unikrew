const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  createPost,
  getPosts,
  toggleLike,
  addComment,
  toggleCommentLike,
  addCommentReply,
} = require('../controllers/feedController');
const { protect } = require('../middleware/authMiddleware');

// Allow up to 25MB for short campus videos/memes
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

router.get('/', protect, getPosts);
router.post('/', protect, upload.array('media', 10), createPost);
router.patch('/:id/like', protect, toggleLike);
router.post('/:id/comment', protect, addComment);
router.patch('/:postId/comment/:commentId/like', protect, toggleCommentLike);
router.post('/:postId/comment/:commentId/reply', protect, addCommentReply);


module.exports = router;
