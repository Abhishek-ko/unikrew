const User = require('../models/User');
const Post = require('../models/Post');
const Listing = require('../models/Listing');
const StudyMaterial = require('../models/StudyMaterial');
const cloudinary = require('../config/cloudinary');
const getCloudinaryPublicId = (url) => {
  const match = url?.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
  return match ? match[1] : null;
};


// GET /api/profile/me — Private profile info + user's own content
exports.getMyProfile = async (req, res) => {
  try {
    const userId = req.user._id;

    const [user, posts, listings, materials] = await Promise.all([
      User.findById(userId).select('-password -otp -otpExpires'),
      Post.find({ author: userId }).sort({ createdAt: -1 }),
      Listing.find({ createdBy: userId }).sort({ createdAt: -1 }),
      StudyMaterial.find({ uploadedBy: userId }).sort({ createdAt: -1 }),
    ]);

    res.json({ user, posts, listings, materials });
  } catch (error) {
    res.status(500).json({ message: 'Failed to load profile', error: error.message });
  }
};

// DELETE /api/profile/post/:id — Delete own feed post
exports.deleteMyPost = async (req, res) => {
  try {
    const deleted = await Post.findOneAndDelete({
      _id: req.params.id,
      author: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Post not found or unauthorized' });
    res.json({ message: 'Post deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete post', error: error.message });
  }
};

// DELETE /api/profile/listing/:id — Delete own Market / Lost & Found listing
exports.deleteMyListing = async (req, res) => {
  try {
    const deleted = await Listing.findOneAndDelete({
      _id: req.params.id,
      createdBy: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Listing not found or unauthorized' });
    res.json({ message: 'Listing deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete listing', error: error.message });
  }
};

// DELETE /api/profile/study/:id — Delete own study material
exports.deleteMyMaterial = async (req, res) => {
  try {
    const deleted = await StudyMaterial.findOneAndDelete({
      _id: req.params.id,
      uploadedBy: req.user._id,
    });
    if (!deleted) return res.status(404).json({ message: 'Material not found or unauthorized' });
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

    const base64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    const uploadRes = await cloudinary.uploader.upload(base64, {
      folder: 'unikrew_avatars',
      transformation: [{ width: 300, height: 300, crop: 'fill', gravity: 'face' }],
    });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: uploadRes.secure_url },
      { new: true }
    ).select('-password -otp -otpExpires');

    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile photo', error: error.message });
  }
};

exports.deleteAvatar = async (req, res) => {
  try {
    const existing = await User.findById(req.user._id);
    if (!existing) return res.status(404).json({ message: 'User not found' });

    if (existing.avatar) {
      const publicId = getCloudinaryPublicId(existing.avatar);
      if (publicId) {
        try {
          await cloudinary.uploader.destroy(publicId);
        } catch (err) {
          console.error('Cloudinary destroy failed:', err.message);
        }
      }
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: '' },
      { new: true }
    ).select('-password -otp -otpExpires');

    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: 'Failed to remove profile photo', error: error.message });
  }
};