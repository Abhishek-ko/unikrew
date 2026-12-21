const Listing = require('../models/Listing');
const cloudinary = require('../config/cloudinary');

// POST /api/listings — Create a Market or Lost & Found post (with optional image)
exports.createListing = async (req, res) => {
  try {
    const { category, subType, title, description, price, location } = req.body;

    if (!category || !subType || !title || !description) {
      return res.status(400).json({ message: 'Please fill all required fields' });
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
      title,
      description,
      price: category === 'BUY_SELL' ? Number(price) || 0 : 0,
      location: location || '',
      image: imageUrls[0] || '',
      images: imageUrls,
      createdBy: req.user._id,
    });

    const populated = await listing.populate('createdBy', 'name');
    res.status(201).json(populated);
  } catch (error) {
    res.status(500).json({ message: 'Failed to create listing', error: error.message });
  }
};


// GET /api/listings?category=BUY_SELL — Fetch listings
exports.getListings = async (req, res) => {
  try {
    const { category, subType } = req.query;
    const filter = {};
    if (category) filter.category = category;
    if (subType) filter.subType = subType;

    const listings = await Listing.find(filter)
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 });

    res.json(listings);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch listings', error: error.message });
  }
};

// PATCH /api/listings/:id/status — Mark as Sold or Claimed (Owner only)
exports.toggleStatus = async (req, res) => {
  try {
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
