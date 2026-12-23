const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
  uploadMaterial,
  getMaterials,
  trackDownload,
  toggleSaveMaterial,
} = require('../controllers/studyController');
const { protect } = require('../middleware/authMiddleware');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 10 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf' || file.mimetype.startsWith('image/')) {
      return cb(null, true);
    }
    cb(new Error('Only PDF and image files are allowed'));
  },
});

router.get('/', protect, getMaterials);
router.post('/', protect, upload.array('files', 10), uploadMaterial);
router.patch('/:id/download', protect, trackDownload);
router.patch('/:id/save', protect, toggleSaveMaterial);

module.exports = router;
