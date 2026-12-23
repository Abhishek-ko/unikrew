const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  getMyProfile,
  updateProfile,
  updateAvatar,
  deleteAvatar,
  deleteMyPost,
  deleteMyListing,
  deleteMyMaterial,
} = require('../controllers/profileController');
const { protect } = require('../middleware/authMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) return cb(null, true);
    cb(new Error('Only image files are allowed for profile photos'));
  },
});

router.get('/me', protect, getMyProfile);
router.put('/me', protect, updateProfile);
router.patch('/avatar', protect, upload.single('avatar'), updateAvatar);
router.delete('/avatar', protect, deleteAvatar);
router.delete('/post/:id', protect, deleteMyPost);
router.delete('/listing/:id', protect, deleteMyListing);
router.delete('/study/:id', protect, deleteMyMaterial);

module.exports = router;
