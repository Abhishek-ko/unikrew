const express = require('express');
const multer = require('multer');
const router = express.Router();
const { createListing, getListings, toggleStatus } = require('../controllers/listingController');
const { protect } = require('../middleware/authMiddleware');

// Store uploaded file in RAM briefly before sending to Cloudinary (max 5MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

router.get('/', protect, getListings);
router.post('/', protect, upload.array('images', 10), createListing);
router.patch('/:id/status', protect, toggleStatus);

module.exports = router;
