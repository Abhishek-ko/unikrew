const mongoose = require('mongoose');
const StudyMaterial = require('../models/StudyMaterial');
const User = require('../models/User');
const cloudinary = require('../config/cloudinary');
const { escapeRegex } = require('../utils/helpers');

const UPLOADER_SELECT = 'name avatar course year';

// POST /api/study — Upload PDF or Image notes
exports.uploadMaterial = async (req, res) => {
  try {
    const { title, subject, semester, type } = req.body;

    if (!title?.trim() || !subject?.trim() || !semester?.trim()) {
      return res.status(400).json({ message: 'Title, subject, and semester are required' });
    }
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'Please attach a PDF or image files' });
    }

    const fileUrls = await Promise.all(
      req.files.map(async (file) => {
        const base64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
        const uploadRes = await cloudinary.uploader.upload(base64, {
          folder: 'unikrew_study',
          resource_type: 'auto',
        });
        return uploadRes.secure_url;
      })
    );

    const material = await StudyMaterial.create({
      title: title.trim(),
      subject: subject.trim(),
      semester: semester.trim(),
      type: ['NOTES', 'PYQ', 'LAB', 'OTHER'].includes(type) ? type : 'NOTES',
      fileUrl: fileUrls[0],
      fileUrls,
      fileName:
        req.files.length > 1
          ? `${req.files.length} files`
          : req.files[0].originalname,
      uploadedBy: req.user._id,
    });

    const populated = await material.populate('uploadedBy', UPLOADER_SELECT);
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to upload study material', error: error.message });
  }
};

// GET /api/study?type=NOTES&q=dbms&semester=Sem%205&sort=popular
exports.getMaterials = async (req, res) => {
  try {
    const { type, q, semester, sort = 'newest' } = req.query;
    const filter = {};
    if (type && type !== 'ALL') filter.type = type;
    if (semester && semester !== 'ALL') {
      filter.semester = { $regex: `^${escapeRegex(semester.trim())}$`, $options: 'i' };
    }
    if (q?.trim()) {
      const safe = escapeRegex(q.trim());
      filter.$or = [
        { title: { $regex: safe, $options: 'i' } },
        { subject: { $regex: safe, $options: 'i' } },
        { semester: { $regex: safe, $options: 'i' } },
      ];
    }

    const sortObj = sort === 'popular' ? { downloads: -1, createdAt: -1 } : { createdAt: -1 };

    const materials = await StudyMaterial.find(filter)
      .populate('uploadedBy', UPLOADER_SELECT)
      .sort(sortObj);

    res.json(materials);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load materials', error: error.message });
  }
};

// PATCH /api/study/:id/download — Track download count
exports.trackDownload = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid material id' });
    }
    const material = await StudyMaterial.findByIdAndUpdate(
      req.params.id,
      { $inc: { downloads: 1 } },
      { new: true }
    );
    if (!material) return res.status(404).json({ message: 'Material not found' });
    res.json({ downloads: material.downloads });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update download count', error: error.message });
  }
};

// PATCH /api/study/:id/save — Bookmark / unbookmark study material
exports.toggleSaveMaterial = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid material id' });
    }
    const material = await StudyMaterial.findById(req.params.id).select('_id');
    if (!material) return res.status(404).json({ message: 'Material not found' });

    const user = await User.findById(req.user._id);
    const idStr = material._id.toString();
    const exists = user.savedMaterials.some((id) => id.toString() === idStr);

    if (exists) {
      user.savedMaterials = user.savedMaterials.filter((id) => id.toString() !== idStr);
    } else {
      user.savedMaterials.push(material._id);
    }
    await user.save();

    res.json({ saved: !exists, savedMaterials: user.savedMaterials });
  } catch (error) {
    res.status(500).json({ message: 'Failed to save material', error: error.message });
  }
};
