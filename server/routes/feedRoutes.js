const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  createPost,
  getPosts,
  deletePost,
  toggleLike,
  toggleSavePost,
  addComment,
  deleteComment,
  toggleCommentLike,
  addCommentReply,
  deleteReply,
  toggleReplyLike,
} = require('../controllers/feedController');
const { protect } = require('../middleware/authMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      return cb(null, true);
    }
    cb(new Error('Only image and video files are allowed'));
  },
});

router.get('/', protect, getPosts);
router.post('/', protect, upload.array('media', 10), createPost);
router.delete('/:id', protect, deletePost);
router.patch('/:id/like', protect, toggleLike);
router.patch('/:id/save', protect, toggleSavePost);
router.post('/:id/comment', protect, addComment);
router.delete('/:postId/comment/:commentId', protect, deleteComment);
router.patch('/:postId/comment/:commentId/like', protect, toggleCommentLike);
router.post('/:postId/comment/:commentId/reply', protect, addCommentReply);
router.delete('/:postId/comment/:commentId/reply/:replyId', protect, deleteReply);
router.patch('/:postId/comment/:commentId/reply/:replyId/like', protect, toggleReplyLike);

module.exports = router;
