const {
  getMyProfile,
  updateAvatar,
  deleteAvatar,
  deleteMyPost,
  deleteMyListing,
  deleteMyMaterial,
} = require('../controllers/profileController');

const express = require('express');
const multer = require('multer');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get('/me', protect, getMyProfile);
router.patch('/avatar', protect, upload.single('avatar'), updateAvatar);
router.delete('/avatar', protect, deleteAvatar);
router.delete('/post/:id', protect, deleteMyPost);
router.delete('/listing/:id', protect, deleteMyListing);
router.delete('/study/:id', protect, deleteMyMaterial);

module.exports = router;
