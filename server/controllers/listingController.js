const mongoose = require('mongoose');
const Listing = require('../models/Listing');
const cloudinary = require('../config/cloudinary');
const { destroyCloudinaryUrls, escapeRegex } = require('../utils/helpers');

const VALID_SUBTYPES = {
  BUY_SELL: ['BOOKS', 'ELECTRONICS', 'HOSTEL', 'OTHER'],
  LOST_FOUND: ['LOST', 'FOUND'],
};

const CREATOR_SELECT = 'name avatar course year';

// POST /api/listings — Create a Market or Lost & Found post
exports.createListing = async (req, res) => {
  try {
    const { category, subType, title, description, price, location } = req.body;

    if (!category || !subType || !title?.trim() || !description?.trim()) {
      return res.status(400).json({ message: 'Please fill all required fields' });
    }
    if (!VALID_SUBTYPES[category]?.includes(subType)) {
      return res.status(400).json({ message: 'Invalid category or item type' });
    }

    const parsedPrice = category === 'BUY_SELL' ? Number(price) : 0;
    if (category === 'BUY_SELL' && (Number.isNaN(parsedPrice) || parsedPrice < 0)) {
      return res.status(400).json({ message: 'Price must be 0 or higher' });
    }

    let imageUrls = [];
    if (req.files && req.files.length > 0) {
      imageUrls = await Promise.all(
        req.files.map(async (file) => {
          const base64 = `data:${file.mimetype};base64,${file.buffer.toString('base64')}`;
          const uploadRes = await cloudinary.uploader.upload(base64, {
            folder: 'unikrew_listings',
          });
          return uploadRes.secure_url;
        })
      );
    }

    const listing = await Listing.create({
      category,
      subType,
      title: title.trim(),
      description: description.trim(),
      price: category === 'BUY_SELL' ? parsedPrice : 0,
      location: location?.trim() || '',
      image: imageUrls[0] || '',
      images: imageUrls,
      createdBy: req.user._id,
    });

    const populated = await listing.populate('createdBy', CREATOR_SELECT);
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create listing', error: error.message });
  }
};

// GET /api/listings?category=BUY_SELL&subType=BOOKS&q=...&status=ACTIVE&sort=newest
exports.getListings = async (req, res) => {
  try {
    const { category, subType, q, status, sort = 'newest' } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (subType && subType !== 'ALL') filter.subType = subType;
    if (status && status !== 'ALL') filter.status = status;
    if (q?.trim()) {
      const safe = escapeRegex(q.trim());
      filter.$or = [
        { title: { $regex: safe, $options: 'i' } },
        { description: { $regex: safe, $options: 'i' } },
        { location: { $regex: safe, $options: 'i' } },
      ];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      price_asc: { price: 1, createdAt: -1 },
      price_desc: { price: -1, createdAt: -1 },
    };

    const listings = await Listing.find(filter)
      .populate('createdBy', CREATOR_SELECT)
      .sort(sortMap[sort] || { createdAt: -1 });

    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch listings', error: error.message });
  }
};

// PATCH /api/listings/:id/status — Mark as Sold or Claimed (Owner only)
exports.toggleStatus = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid listing id' });
    }
    const listing = await Listing.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    if (listing.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the creator can update this' });
    }

    listing.status = listing.status === 'ACTIVE' ? 'COMPLETED' : 'ACTIVE';
    await listing.save();
    res.json(listing);
  } catch (error) {
    res.status(500).json({ message: 'Failed to update status', error: error.message });
  }
};

// DELETE /api/listings/:id — Delete own listing
exports.deleteListing = async (req, res) => {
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
