const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select(
        '-password -otp -otpExpiry -otpAttempts -otpLastSentAt -resetOtp -resetOtpExpiry -resetOtpAttempts -resetOtpLastSentAt'
      );
      if (!req.user) return res.status(401).json({ message: 'User not found' });
      return next();
    } catch {
      return res.status(401).json({ message: 'Not authorized, invalid token' });
    }
  }

  return res.status(401).json({ message: 'Not authorized, no token provided' });
};

module.exports = { protect };
