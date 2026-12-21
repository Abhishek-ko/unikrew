const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['BUY_SELL', 'LOST_FOUND'],
      required: true,
    },
    subType: {
      type: String, // 'LOST' | 'FOUND' | 'BOOKS' | 'ELECTRONICS' | 'HOSTEL' | 'OTHER'
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    price: { type: Number, default: 0 },        // Used for BUY_SELL
    location: { type: String, default: '' },    // Where lost/found or pickup spot
    image: { type: String, default: '' }, 
    images: [{ type: String }],  // Cloudinary URL
    status: {
      type: String,
      enum: ['ACTIVE', 'COMPLETED'],
      default: 'ACTIVE',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Listing', listingSchema);
