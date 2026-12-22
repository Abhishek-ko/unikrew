const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    collegeEmail: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    phone: { type: String, required: true },
    course: { type: String, required: true },   // e.g., B.Tech CSE
    year: { type: String, required: true },     // e.g., 3rd Year
    section: { type: String, required: true },  // e.g., 3FD
    avatar: { type: String, default: '' },
    isVerified: { type: Boolean, default: false },
    otp: { type: String },
    otpExpiry: { type: Date },
    avatar: { type: String, default: '' },

  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
    