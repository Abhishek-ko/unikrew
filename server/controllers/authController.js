const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendOtpEmail } = require('../utils/sendEmail');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTP_EXPIRY_MS = 10 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  collegeEmail: user.collegeEmail,
  phone: user.phone,
  course: user.course,
  year: user.year,
  section: user.section,
  bio: user.bio || '',
  avatar: user.avatar || '',
  savedPosts: user.savedPosts || [],
  savedMaterials: user.savedMaterials || [],
});

// 1. POST /api/auth/register — Register student & send 6-digit OTP email
exports.register = async (req, res) => {
  try {
    const { name, collegeEmail, password, phone, course, year, section } = req.body;

    if (
      !name?.trim() ||
      !collegeEmail?.trim() ||
      !password ||
      !phone?.trim() ||
      !course?.trim() ||
      !year?.trim() ||
      !section?.trim()
    ) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const normalizedEmail = collegeEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }

    const existingUser = await User.findOne({ collegeEmail: normalizedEmail });
    if (existingUser && existingUser.isVerified) {
      return res.status(400).json({ message: 'Account already exists with this email' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const otp = generateOtp();
    const otpExpiry = new Date(Date.now() + OTP_EXPIRY_MS);
    const now = new Date();

    if (existingUser && !existingUser.isVerified) {
      existingUser.name = name.trim();
      existingUser.password = hashedPassword;
      existingUser.phone = phone.trim();
      existingUser.course = course.trim();
      existingUser.year = year.trim();
      existingUser.section = section.trim();
      existingUser.otp = otp;
      existingUser.otpExpiry = otpExpiry;
      existingUser.otpAttempts = 0;
      existingUser.otpLastSentAt = now;
      await existingUser.save();
    } else {
      await User.create({
        name: name.trim(),
        collegeEmail: normalizedEmail,
        password: hashedPassword,
        phone: phone.trim(),
        course: course.trim(),
        year: year.trim(),
        section: section.trim(),
        otp,
        otpExpiry,
        otpAttempts: 0,
        otpLastSentAt: now,
      });
    }

    try {
      await sendOtpEmail({ to: normalizedEmail, otp, name: name.trim(), purpose: 'verify' });
    } catch (mailError) {
      console.error('OTP email error:', mailError.message);
      return res.status(500).json({
        message: 'Account saved, but failed to send OTP email. Use Resend OTP to try again.',
      });
    }

    res.status(201).json({ message: 'OTP sent to your college email!' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 2. POST /api/auth/resend-otp — Resend verification code with 30s cooldown
exports.resendOtp = async (req, res) => {
  try {
    const { collegeEmail } = req.body;
    if (!collegeEmail?.trim()) {
      return res.status(400).json({ message: 'Email is required' });
    }

    const normalizedEmail = collegeEmail.trim().toLowerCase();
    const user = await User.findOne({ collegeEmail: normalizedEmail });
    if (!user) return res.status(404).json({ message: 'Account not found. Please sign up first.' });
    if (user.isVerified) return res.status(400).json({ message: 'Account is already verified' });

    if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < OTP_COOLDOWN_MS) {
      const waitSec = Math.ceil(
        (OTP_COOLDOWN_MS - (Date.now() - user.otpLastSentAt.getTime())) / 1000
      );
      return res.status(429).json({ message: `Please wait ${waitSec}s before requesting a new code` });
    }

    const otp = generateOtp();
    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + OTP_EXPIRY_MS);
    user.otpAttempts = 0;
    user.otpLastSentAt = new Date();
    await user.save();

    await sendOtpEmail({ to: normalizedEmail, otp, name: user.name, purpose: 'verify' });
    res.json({ message: 'A new 6-digit OTP has been sent to your email' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to resend OTP', error: error.message });
  }
};

// 3. POST /api/auth/verify-otp — Verify OTP & log the user in
exports.verifyOtp = async (req, res) => {
  try {
    const { collegeEmail, otp } = req.body;

    if (!collegeEmail?.trim() || !otp?.trim()) {
      return res.status(400).json({ message: 'Email and OTP are required' });
    }

    const normalizedEmail = collegeEmail.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const user = await User.findOne({ collegeEmail: normalizedEmail });
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.isVerified) return res.status(400).json({ message: 'Already verified' });

    if ((user.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        message: 'Too many wrong attempts. Please tap Resend OTP for a fresh code.',
      });
    }

    if (!user.otp || !user.otpExpiry || user.otpExpiry.getTime() < Date.now()) {
      return res.status(400).json({ message: 'OTP expired. Please request a new code.' });
    }

    if (user.otp !== cleanOtp) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;
      await user.save();
      const left = Math.max(0, MAX_OTP_ATTEMPTS - user.otpAttempts);
      return res.status(400).json({
        message: left > 0 ? `Invalid OTP. ${left} attempt(s) left.` : 'Invalid OTP. Please resend a new code.',
      });
    }

    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;
    user.otpAttempts = 0;
    user.otpLastSentAt = undefined;
    await user.save();

    res.json({
      message: 'Email verified successfully!',
      token: generateToken(user._id),
      user: formatUser(user),
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 4. POST /api/auth/login — Login with email & password
exports.login = async (req, res) => {
  try {
    const { collegeEmail, password } = req.body;

    if (!collegeEmail?.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const normalizedEmail = collegeEmail.trim().toLowerCase();

    const user = await User.findOne({ collegeEmail: normalizedEmail });
    if (!user) return res.status(400).json({ message: 'Invalid email or password' });
    if (!user.isVerified) {
      return res.status(403).json({
        message: 'Please verify your email OTP first',
        needsVerification: true,
        collegeEmail: normalizedEmail,
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid email or password' });

    res.json({
      token: generateToken(user._id),
      user: formatUser(user),
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 5. POST /api/auth/forgot-password — Send 6-digit password reset code
exports.forgotPassword = async (req, res) => {
  try {
    const { collegeEmail } = req.body;
    if (!collegeEmail?.trim()) {
      return res.status(400).json({ message: 'Please enter your college email' });
    }

    const normalizedEmail = collegeEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }

    const user = await User.findOne({ collegeEmail: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: 'No account found with this email' });
    }

    if (
      user.resetOtpLastSentAt &&
      Date.now() - user.resetOtpLastSentAt.getTime() < OTP_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_COOLDOWN_MS - (Date.now() - user.resetOtpLastSentAt.getTime())) / 1000
      );
      return res.status(429).json({
        message: `Please wait ${waitSec}s before requesting another code`,
      });
    }

    const otp = generateOtp();
    user.resetOtp = otp;
    user.resetOtpExpiry = new Date(Date.now() + OTP_EXPIRY_MS);
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = new Date();
    await user.save();

    try {
      await sendOtpEmail({ to: normalizedEmail, otp, name: user.name, purpose: 'reset' });
    } catch (mailError) {
      console.error('Reset email error:', mailError.message);
      return res.status(500).json({
        message: 'Failed to send reset code email. Please try again in a moment.',
      });
    }

    res.json({ message: 'Password reset code sent to your college email!' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 6. POST /api/auth/reset-password — Verify reset OTP & update password
exports.resetPassword = async (req, res) => {
  try {
    const { collegeEmail, otp, newPassword } = req.body;

    if (!collegeEmail?.trim() || !otp?.trim() || !newPassword) {
      return res.status(400).json({ message: 'Email, reset code, and new password are required' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const normalizedEmail = collegeEmail.trim().toLowerCase();
    const cleanOtp = otp.trim();

    const user = await User.findOne({ collegeEmail: normalizedEmail });
    if (!user) {
      return res.status(404).json({ message: 'Account not found' });
    }

    if ((user.resetOtpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        message: 'Too many wrong attempts. Please request a new reset code.',
      });
    }

    if (
      !user.resetOtp ||
      !user.resetOtpExpiry ||
      user.resetOtpExpiry.getTime() < Date.now()
    ) {
      return res.status(400).json({ message: 'Reset code expired. Please request a new one.' });
    }

    if (user.resetOtp !== cleanOtp) {
      user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1;
      await user.save();
      const left = Math.max(0, MAX_OTP_ATTEMPTS - user.resetOtpAttempts);
      return res.status(400).json({
        message:
          left > 0
            ? `Invalid reset code. ${left} attempt(s) left.`
            : 'Invalid reset code. Please request a new one.',
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.isVerified = true;
    user.resetOtp = undefined;
    user.resetOtpExpiry = undefined;
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = undefined;
    user.otp = undefined;
    user.otpExpiry = undefined;
    user.otpAttempts = 0;
    user.otpLastSentAt = undefined;
    await user.save();

    res.json({ message: 'Password updated! You can log in now.' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// 7. GET /api/auth/me — Get logged-in user profile (Protected)
exports.getMe = async (req, res) => {
  res.json(formatUser(req.user));
};
