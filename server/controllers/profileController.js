const mongoose = require('mongoose');
const User = require('../models/User');
const Post = require('../models/Post');
const Listing = require('../models/Listing');
const StudyMaterial = require('../models/StudyMaterial');
const cloudinary = require('../config/cloudinary');
const { destroyCloudinaryUrls } = require('../utils/helpers');

const SAFE_USER_SELECT =
  '-password -otp -otpExpiry -otpAttempts -otpLastSentAt -resetOtp -resetOtpExpiry -resetOtpAttempts -resetOtpLastSentAt';
const AUTHOR_SELECT = 'name avatar course year';

// GET /api/profile/me — Private profile info + user's own content + saved bookmarks
exports.getMyProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    const [user, posts, listings, materials] = await Promise.all([
      User.findById(userId).select(SAFE_USER_SELECT),
      Post.find({ author: userId }).sort({ createdAt: -1 }),
      Listing.find({ createdBy: userId }).sort({ createdAt: -1 }),
      StudyMaterial.find({ uploadedBy: userId }).sort({ createdAt: -1 }),
    ]);

    const [savedPosts, savedMaterials] = await Promise.all([
      user?.savedPosts?.length
        ? Post.find({ _id: { $in: user.savedPosts } })
            .populate('author', AUTHOR_SELECT)
            .sort({ createdAt: -1 })
        : [],
      user?.savedMaterials?.length
        ? StudyMaterial.find({ _id: { $in: user.savedMaterials } })
            .populate('uploadedBy', AUTHOR_SELECT)
            .sort({ createdAt: -1 })
        : [],
    ]);

    res.json({ user, posts, listings, materials, savedPosts, savedMaterials });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load profile', error: error.message });
  }
};

// PUT /api/profile/me — Update editable student profile details
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, course, year, section, bio } = req.body;

    if (!name?.trim() || !phone?.trim() || !course?.trim() || !year?.trim() || !section?.trim()) {
      return res.status(400).json({ message: 'Name, phone, course, year, and section are required' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        name: name.trim().slice(0, 80),
        phone: phone.trim().slice(0, 20),
        course: course.trim().slice(0, 40),
        year: year.trim().slice(0, 20),
        section: section.trim().slice(0, 20),
        bio: (bio || '').trim().slice(0, 180),
      },
      { new: true, runValidators: true }
    ).select(SAFE_USER_SELECT);

    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
};

// DELETE /api/profile/post/:id — Delete own feed post
exports.deleteMyPost = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid post id' });
    }
    const deleted = await Post.findOneAndDelete({
      _id: req.params.id,
      author: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Post not found or unauthorized' });

    await destroyCloudinaryUrls([deleted.mediaUrl, ...(deleted.mediaUrls || [])]);
    await User.updateMany({ savedPosts: deleted._id }, { $pull: { savedPosts: deleted._id } });

    res.json({ message: 'Post deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete post', error: error.message });
  }
};

// DELETE /api/profile/listing/:id — Delete own Market / Lost & Found listing
exports.deleteMyListing = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid listing id' });
    }
    const deleted = await Listing.findOneAndDelete({
      _id: req.params.id,
      createdBy: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Listing not found or unauthorized' });

    await destroyCloudinaryUrls([deleted.image, ...(deleted.images || [])]);
    res.json({ message: 'Listing deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete listing', error: error.message });
  }
};

// DELETE /api/profile/study/:id — Delete own study material
exports.deleteMyMaterial = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid material id' });
    }
    const deleted = await StudyMaterial.findOneAndDelete({
      _id: req.params.id,
      uploadedBy: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Material not found or unauthorized' });

    await destroyCloudinaryUrls([deleted.fileUrl, ...(deleted.fileUrls || [])]);
    await User.updateMany(
      { savedMaterials: deleted._id },
      { $pull: { savedMaterials: deleted._id } }
    );

    res.json({ message: 'Study material deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete material', error: error.message });
  }
};

// PATCH /api/profile/avatar — Upload or change profile photo
exports.updateAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image' });
    }
    if (!req.file.mimetype.startsWith('image/')) {
      return res.status(400).json({ message: 'Only image files are allowed' });
    }

    const existing = await User.findById(req.user._id).select('avatar');

    const base64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const uploadRes = await cloudinary.uploader.upload(base64, {
      folder: 'unikrew_avatars',
      transformation: [{ width: 320, height: 320, crop: 'fill', gravity: 'face' }],
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: uploadRes.secure_url },
      { new: true }
    ).select(SAFE_USER_SELECT);

    // Clean up previous avatar after the new one is saved
    if (existing?.avatar) {
      destroyCloudinaryUrls([existing.avatar]);
    }

    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile photo', error: error.message });
  }
};

// DELETE /api/profile/avatar — Remove profile photo
exports.deleteAvatar = async (req, res) => {
  try {
    const existing = await User.findById(req.user._id);
    if (!existing) return res.status(404).json({ message: 'User not found' });

    if (existing.avatar) {
      await destroyCloudinaryUrls([existing.avatar]);
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: '' },
      { new: true }
    ).select(SAFE_USER_SELECT);

    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Failed to remove profile photo', error: error.message });
  }
};