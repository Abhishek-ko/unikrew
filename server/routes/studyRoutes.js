const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  uploadMaterial,
  getMaterials,
  trackDownload,
} = require('../controllers/studyController');
const { protect } = require('../middleware/authMiddleware');

// Allow up to 10MB for PDFs/notes
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.get('/', protect, getMaterials);
router.post('/', protect, upload.array('files', 10), uploadMaterial);
router.patch('/:id/download', protect, trackDownload);

module.exports = router;
