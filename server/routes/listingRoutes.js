const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  createListing,
  getListings,
  toggleStatus,
  deleteListing,
} = require('../controllers/listingController');
const { protect } = require('../middleware/authMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) return cb(null, true);
    cb(new Error('Only image files are allowed for listings'));
  },
});

router.get('/', protect, getListings);
router.post('/', protect, upload.array('images', 10), createListing);
router.patch('/:id/status', protect, toggleStatus);
router.delete('/:id', protect, deleteListing);

module.exports = router;
