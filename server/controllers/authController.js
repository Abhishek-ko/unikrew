const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Helper: Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
};

// 1. POST /api/auth/register — Register student & generate 6-digit OTP
exports.register = async (req, res) => {
  try {
    const { name, collegeEmail, password, phone, course, year, section } = req.body;

    if (!name || !collegeEmail || !password || !phone || !course || !year || !section) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const existingUser = await User.findOne({ collegeEmail });
    if (existingUser && existingUser.isVerified) {
      return res.status(400).json({ message: 'Account already exists with this email' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    if (existingUser && !existingUser.isVerified) {
      // Update unverified user with fresh OTP
      existingUser.name = name;
      existingUser.password = hashedPassword;
      existingUser.phone = phone;
      existingUser.course = course;
      existingUser.year = year;
      existingUser.section = section;
      existingUser.otp = otp;
      existingUser.otpExpiry = otpExpiry;
      await existingUser.save();
    } else {
      await User.create({
        name,
        collegeEmail,
        password: hashedPassword,
        phone,
        course,
        year,
        section,
        otp,
        otpExpiry,
      });
    }

    // Prints OTP in terminal for instant local testing
    console.log(`\n🔑 [UniKrew OTP] Email: ${collegeEmail} | OTP: ${otp}\n`);

    res.status(201).json({
      message: 'OTP generated! Check your email (or terminal in dev mode).',
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 2. POST /api/auth/verify-otp — Verify OTP & log the user in
exports.verifyOtp = async (req, res) => {
  try {
    const { collegeEmail, otp } = req.body;

    const user = await User.findOne({ collegeEmail });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isVerified) return res.status(400).json({ message: 'Already verified' });

    if (user.otp !== otp || user.otpExpiry < Date.now()) {
      return res.status(400).json({ message: 'Invalid or expired OTP' });
    }

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;
    await user.save();

    res.json({
      message: 'Email verified successfully!',
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        collegeEmail: user.collegeEmail,
        course: user.course,
        year: user.year,
        section: user.section,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 3. POST /api/auth/login — Login with email & password
exports.login = async (req, res) => {
  try {
    const { collegeEmail, password } = req.body;

    const user = await User.findOne({ collegeEmail });
    if (!user) return res.status(400).json({ message: 'Invalid email or password' });
    if (!user.isVerified) {
      return res.status(403).json({ message: 'Please verify your email OTP first' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid email or password' });

    res.json({
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        collegeEmail: user.collegeEmail,
        phone: user.phone,
        course: user.course,
        year: user.year,
        section: user.section,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 4. GET /api/auth/me — Get logged-in user profile (Protected)
exports.getMe = async (req, res) => {
  res.json(req.user);
};
