const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const RegistrationOtp = require('../models/RegistrationOtp');
const LoyaltyPoints = require('../models/LoyaltyPoints');
const { protect } = require('../middleware/authMiddleware');
const { sendOtpEmail } = require('../utils/emailService');
const { generateNextCustomerId } = require('../utils/customerId');
const { normalizeIndianPhone } = require('../utils/phone');
const { permanentlyDeleteCustomerAccount } = require('../utils/accountDeletion');

const router = express.Router();

const generateToken = (id, tokenVersion = 0) =>
  jwt.sign({ id, tv: tokenVersion }, process.env.JWT_SECRET || 'dev_chilli_express_secret', {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });

const otpIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { message: 'Too many OTP requests from this network. Please try again after 15 minutes.' },
});

const sha256 = (val) => crypto.createHash('sha256').update(String(val)).digest('hex');

const safeEqualHex = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
};

// GET /api/auth/check-phone?phone=... (Frontend instant duplicate check)
router.get('/check-phone', async (req, res, next) => {
  try {
    const normalized = normalizeIndianPhone(req.query.phone);
    if (!normalized) {
      return res.status(400).json({ valid: false, available: false, message: 'Enter a valid 10-digit Indian mobile number.' });
    }
    const existing = await User.findOne({ phone: normalized }).select('_id');
    if (existing) {
      return res.json({
        valid: true,
        available: false,
        normalizedPhone: normalized,
        message: 'This mobile number is already registered with another Chilli Express account.',
      });
    }
    return res.json({ valid: true, available: true, normalizedPhone: normalized });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/send-register-otp (Registration Email OTP ONLY)
router.post('/send-register-otp', otpIpLimiter, async (req, res, next) => {
  try {
    const { name, email, phone } = req.body;
    const rawEmail = (email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    const existing = await User.findOne({ email: rawEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }
    const existingPhone = await User.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      return res.status(409).json({
        message: 'This mobile number is already registered. One phone number can only have one customer account.',
      });
    }

    const now = Date.now();
    let otpDoc = await RegistrationOtp.findOne({ email: rawEmail });

    if (otpDoc) {
      const elapsed = now - new Date(otpDoc.lastSentAt).getTime();
      if (elapsed < 30 * 1000) {
        const waitSec = Math.ceil((30 * 1000 - elapsed) / 1000);
        return res.status(429).json({ message: `Please wait ${waitSec} seconds before requesting another OTP.` });
      }
      const windowMs = 15 * 60 * 1000;
      const inWindow = now - new Date(otpDoc.windowStart).getTime() < windowMs;
      if (inWindow && otpDoc.requestCount >= 5) {
        return res.status(429).json({ message: 'Maximum OTP requests reached. Please try again after 15 minutes.' });
      }
      otpDoc.requestCount = inWindow ? otpDoc.requestCount + 1 : 1;
      otpDoc.windowStart = inWindow ? otpDoc.windowStart : new Date(now);
    } else {
      otpDoc = new RegistrationOtp({
        email: rawEmail,
        otpHash: 'pending',
        expiresAt: new Date(now + 10 * 60 * 1000),
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    otpDoc.phone = normalizedPhone;
    otpDoc.otpHash = sha256(otp);
    otpDoc.expiresAt = new Date(now + 10 * 60 * 1000); // 10 minutes
    otpDoc.attempts = 0;
    otpDoc.lastSentAt = new Date(now);
    await otpDoc.save();

    try {
      await sendOtpEmail({ to: rawEmail, name, otp, expiryMinutes: 10, purpose: 'register' });
    } catch (mailErr) {
      await RegistrationOtp.deleteOne({ email: rawEmail });
      console.error('Registration OTP email delivery failed:', mailErr.message);
      return res.status(500).json({
        message: 'Unable to send verification OTP email right now. Please verify SMTP email configuration or try again later.',
      });
    }

    res.json({ message: 'A 6-digit verification OTP has been sent to your email address.', cooldownSeconds: 30 });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/register (Requires verified Email OTP)
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, password, referralCode, otp } = req.body;
    const rawEmail = (email || '').trim().toLowerCase();
    if (!name || !rawEmail || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }

    const normalizedPhone = normalizeIndianPhone(phone);
    if (!normalizedPhone) {
      return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number.' });
    }

    const cleanOtp = String(otp || '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({ message: 'Please enter the 6-digit email verification OTP.' });
    }

    const otpDoc = await RegistrationOtp.findOne({ email: rawEmail });
    if (!otpDoc) {
      return res.status(400).json({ message: 'Please request an email verification OTP first.' });
    }
    if (new Date(otpDoc.expiresAt).getTime() < Date.now()) {
      await RegistrationOtp.deleteOne({ email: rawEmail });
      return res.status(400).json({ message: 'OTP has expired. Please request a new OTP.' });
    }
    if ((otpDoc.attempts || 0) >= 5) {
      await RegistrationOtp.deleteOne({ email: rawEmail });
      return res.status(429).json({ message: 'Maximum failed OTP attempts reached. Please request a new OTP.' });
    }

    if (!safeEqualHex(sha256(cleanOtp), otpDoc.otpHash)) {
      otpDoc.attempts = (otpDoc.attempts || 0) + 1;
      const remaining = 5 - otpDoc.attempts;
      if (remaining <= 0) {
        await RegistrationOtp.deleteOne({ email: rawEmail });
        return res.status(429).json({ message: 'Maximum 5 failed attempts reached. OTP invalidated. Please request a new OTP.' });
      }
      await otpDoc.save();
      return res.status(400).json({ message: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` });
    }

    const existing = await User.findOne({ email: rawEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists' });
    }
    const existingPhone = await User.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      return res.status(409).json({
        message: 'This mobile number is already registered. One phone number can only have one customer account.',
      });
    }

    // Consume OTP (single-use)
    await RegistrationOtp.deleteOne({ email: rawEmail });

    let startingPoints = 100;
    let referredBy = '';
    if (referralCode) {
      const referrer = await User.findOne({ referralCode: referralCode.trim().toUpperCase() });
      if (referrer) {
        referredBy = referrer.referralCode;
        startingPoints += 150;
        referrer.loyaltyPoints += 150;
        await referrer.save();
        await LoyaltyPoints.create({
          user: referrer._id,
          points: 150,
          type: 'Referral',
          description: `Referral bonus for inviting ${name}`,
        });
      }
    }

    const customerId = await generateNextCustomerId();

    const user = await User.create({
      name,
      email: rawEmail,
      phone: normalizedPhone,
      password,
      role: 'customer',
      customerId,
      loyaltyPoints: startingPoints,
      referredBy,
    });

    await LoyaltyPoints.create({
      user: user._id,
      points: startingPoints,
      type: 'Bonus',
      description: referredBy ? 'Welcome + Referral Bonus' : 'Welcome Bonus',
    });

    const token = generateToken(user._id, user.tokenVersion || 0);
    res.status(201).json({
      token,
      user: {
        _id: user._id,
        customerId: user.customerId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        loyaltyPoints: user.loyaltyPoints,
        membershipTier: user.membershipTier,
        referralCode: user.referralCode,
        language: user.language,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login (supports email OR phone number, and optional expectedRole)
router.post('/login', async (req, res, next) => {
  try {
    const { email, identifier, password, expectedRole } = req.body;
    const loginId = (identifier || email || '').trim();
    if (!loginId || !password) {
      return res.status(400).json({ message: 'Email/phone and password are required' });
    }
    const normalizedLoginPhone = normalizeIndianPhone(loginId);
    const user = await User.findOne({
      $or: [
        { email: loginId.toLowerCase() },
        { phone: loginId },
        ...(normalizedLoginPhone ? [{ phone: normalizedLoginPhone }] : []),
      ],
    }).select('+password');

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials. Please check your email/phone and password.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ message: 'Account is deactivated. Contact Admin.' });
    }
    if (user.isBlocked) {
      return res.status(403).json({
        message: `Your account is blocked (${user.blockReason || 'Suspended by Admin'}). Please contact Chilli Express support for assistance.`,
        isBlocked: true,
      });
    }
    if (expectedRole && user.role !== expectedRole) {
      return res.status(403).json({
        message: `Access denied. This portal is restricted to ${expectedRole.toUpperCase()} accounts.`,
      });
    }

    if (user.role === 'customer' && !user.customerId) {
      user.customerId = await generateNextCustomerId();
      await user.save();
    }

    const token = generateToken(user._id, user.tokenVersion || 0);
    res.json({
      token,
      user: {
        _id: user._id,
        customerId: user.customerId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        loyaltyPoints: user.loyaltyPoints,
        membershipTier: user.membershipTier,
        referralCode: user.referralCode,
        address: user.address,
        wishlist: user.wishlist,
        language: user.language,
        isPrimaryOwner: user.isPrimaryOwner,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).populate('wishlist');
    if (user && user.role === 'customer' && !user.customerId) {
      user.customerId = await generateNextCustomerId();
      await user.save();
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/profile
router.put('/profile', protect, async (req, res, next) => {
  try {
    const { name, phone, address, language } = req.body;
    const user = await User.findById(req.user._id);
    if (name) user.name = name;
    if (phone !== undefined && String(phone).trim() !== '') {
      const normalizedPhone = normalizeIndianPhone(phone);
      if (!normalizedPhone) {
        return res.status(400).json({ message: 'Please enter a valid 10-digit Indian mobile number.' });
      }
      if (normalizedPhone !== user.phone) {
        const dup = await User.findOne({ phone: normalizedPhone, _id: { $ne: user._id } });
        if (dup) {
          return res.status(409).json({
            message: 'This mobile number is already registered with another account.',
          });
        }
        user.phone = normalizedPhone;
      }
    }
    if (address) user.address = { ...user.address, ...address };
    if (language && ['en', 'hi'].includes(language)) user.language = language;
    await user.save();
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/auth/me - Customer self-deletion with password confirmation
router.delete('/me', protect, async (req, res, next) => {
  try {
    const { password } = req.body || {};
    if (!password) {
      return res.status(400).json({ message: 'Please enter your current password to confirm account deletion.' });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ message: 'Account not found' });
    if (user.isPrimaryOwner || user.role === 'admin') {
      return res.status(403).json({ message: 'Admin/Owner accounts cannot be self-deleted.' });
    }
    const matches = await user.matchPassword(password);
    if (!matches) {
      return res.status(401).json({ message: 'Incorrect password. Account deletion cancelled.' });
    }
    const result = await permanentlyDeleteCustomerAccount(user._id, {
      deletedBy: 'customer self-service',
      actorName: user.name,
    });
    res.json({ message: 'Your account has been permanently deleted.', ...result });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/wishlist/:foodId
router.post('/wishlist/:foodId', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const { foodId } = req.params;
    const idx = user.wishlist.findIndex((id) => id.toString() === foodId);
    if (idx > -1) {
      user.wishlist.splice(idx, 1);
    } else {
      user.wishlist.push(foodId);
    }
    await user.save();
    await user.populate('wishlist');
    res.json({ wishlist: user.wishlist });
  } catch (err) {
    next(err);
  }
});

// OTP helpers (otpIpLimiter, sha256, safeEqualHex) are defined at the top of this router

const isStrongPassword = (pw) =>
  typeof pw === 'string' &&
  pw.length >= 8 &&
  /[A-Z]/.test(pw) &&
  /[a-z]/.test(pw) &&
  /[0-9]/.test(pw) &&
  /[^A-Za-z0-9]/.test(pw);

// PUT /api/auth/change-password (authenticated)
const handleChangePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        message: 'Current password, new password, and confirm password are required.',
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        message: 'New password and confirm password do not match.',
      });
    }

    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        message:
          'New password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Not authorized, account inactive or not found.' });
    }

    const isCurrentValid = await user.matchPassword(currentPassword);
    if (!isCurrentValid) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    if (currentPassword === newPassword || (await user.matchPassword(newPassword))) {
      return res.status(400).json({
        message: 'New password cannot be the same as your current password.',
      });
    }

    user.password = newPassword; // Hashed via pre-save bcrypt hook
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
};

router.put('/change-password', protect, handleChangePassword);
router.post('/change-password', protect, handleChangePassword);

const handleSendResetOtp = async (req, res, next) => {
  try {
    const rawEmail = (req.body.email || '').trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(rawEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const user = await User.findOne({ email: rawEmail }).select(
      '+resetOtpLastSentAt +resetOtpRequestCount +resetOtpWindowStart'
    );

    // Generic response to avoid leaking whether an email exists
    const genericMsg = 'If an account is registered with this email, a 6-digit OTP has been sent to your inbox.';
    if (!user || !user.isActive) {
      return res.json({ message: genericMsg });
    }

    const now = Date.now();
    // 30-second resend cooldown
    if (user.resetOtpLastSentAt && now - new Date(user.resetOtpLastSentAt).getTime() < 30 * 1000) {
      const waitSec = Math.ceil((30 * 1000 - (now - new Date(user.resetOtpLastSentAt).getTime())) / 1000);
      return res.status(429).json({ message: `Please wait ${waitSec} seconds before requesting another OTP.` });
    }

    // Per-account rate limit: max 5 OTPs per 15-minute window
    const windowMs = 15 * 60 * 1000;
    const inWindow = user.resetOtpWindowStart && now - new Date(user.resetOtpWindowStart).getTime() < windowMs;
    if (inWindow && (user.resetOtpRequestCount || 0) >= 5) {
      return res.status(429).json({ message: 'Maximum OTP requests reached. Please try again after 15 minutes.' });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    user.resetOtpHash = sha256(otp);
    user.resetOtpExpires = new Date(now + 5 * 60 * 1000); // 5 minutes
    user.resetOtpAttempts = 0;
    user.resetOtpLastSentAt = new Date(now);
    user.resetOtpWindowStart = inWindow ? user.resetOtpWindowStart : new Date(now);
    user.resetOtpRequestCount = inWindow ? (user.resetOtpRequestCount || 0) + 1 : 1;
    // Invalidate any prior reset authorization token
    user.resetAuthTokenHash = undefined;
    user.resetAuthTokenExpires = undefined;
    await user.save();

    try {
      await sendOtpEmail({ to: user.email, name: user.name, otp, expiryMinutes: 5 });
    } catch (mailErr) {
      // Roll back OTP if email delivery fails
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      await user.save();
      console.error('OTP email delivery failed:', mailErr.message);
      return res.status(500).json({
        message: 'Unable to send OTP email right now. Please verify SMTP email configuration or try again later.',
      });
    }

    res.json({ message: 'OTP sent to your registered email address.' });
  } catch (err) {
    next(err);
  }
};

// POST /api/auth/forgot-password
router.post('/forgot-password', otpIpLimiter, handleSendResetOtp);

// POST /api/auth/resend-reset-otp
router.post('/resend-reset-otp', otpIpLimiter, handleSendResetOtp);

// POST /api/auth/verify-reset-otp
router.post('/verify-reset-otp', otpIpLimiter, async (req, res, next) => {
  try {
    const rawEmail = (req.body.email || '').trim().toLowerCase();
    const otp = String(req.body.otp || '').trim();
    if (!rawEmail || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Please enter a valid email and 6-digit OTP.' });
    }

    const user = await User.findOne({ email: rawEmail }).select(
      '+resetOtpHash +resetOtpExpires +resetOtpAttempts'
    );
    if (!user || !user.resetOtpHash || !user.resetOtpExpires) {
      return res.status(400).json({ message: 'Invalid or expired OTP. Please request a new OTP.' });
    }

    if (new Date(user.resetOtpExpires).getTime() < Date.now()) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      user.resetOtpAttempts = 0;
      await user.save();
      return res.status(400).json({ message: 'OTP has expired. Please request a new OTP.' });
    }

    if ((user.resetOtpAttempts || 0) >= 5) {
      user.resetOtpHash = undefined;
      user.resetOtpExpires = undefined;
      await user.save();
      return res.status(429).json({ message: 'Maximum failed attempts reached. OTP invalidated. Please request a new OTP.' });
    }

    const incomingHash = sha256(otp);
    if (!safeEqualHex(incomingHash, user.resetOtpHash)) {
      user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1;
      const remaining = 5 - user.resetOtpAttempts;
      if (remaining <= 0) {
        user.resetOtpHash = undefined;
        user.resetOtpExpires = undefined;
        await user.save();
        return res.status(429).json({ message: 'Maximum 5 failed attempts reached. OTP has been invalidated. Please request a new OTP.' });
      }
      await user.save();
      return res.status(400).json({ message: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` });
    }

    // OTP verified: make single-use and issue short-lived reset authorization token
    const resetToken = crypto.randomBytes(32).toString('hex');
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    user.resetOtpAttempts = 0;
    user.resetAuthTokenHash = sha256(resetToken);
    user.resetAuthTokenExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    await user.save();

    res.json({
      message: 'OTP verified successfully.',
      resetToken,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', otpIpLimiter, async (req, res, next) => {
  try {
    const rawEmail = (req.body.email || '').trim().toLowerCase();
    const { resetToken, newPassword, confirmPassword } = req.body;

    if (!rawEmail || !resetToken) {
      return res.status(400).json({ message: 'Invalid or missing reset authorization.' });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }
    if (!isStrongPassword(newPassword)) {
      return res.status(400).json({
        message: 'Password must be at least 8 characters and include uppercase, lowercase, number, and special character.',
      });
    }

    const user = await User.findOne({ email: rawEmail }).select(
      '+resetAuthTokenHash +resetAuthTokenExpires +password'
    );
    if (!user || !user.resetAuthTokenHash || !user.resetAuthTokenExpires) {
      return res.status(400).json({ message: 'Reset session expired or invalid. Please verify OTP again.' });
    }

    if (new Date(user.resetAuthTokenExpires).getTime() < Date.now()) {
      user.resetAuthTokenHash = undefined;
      user.resetAuthTokenExpires = undefined;
      await user.save();
      return res.status(400).json({ message: 'Reset authorization token has expired. Please restart forgot password.' });
    }

    if (!safeEqualHex(sha256(resetToken), user.resetAuthTokenHash)) {
      return res.status(400).json({ message: 'Invalid reset authorization token.' });
    }

    user.password = newPassword; // hashed via pre-save hook
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    user.resetAuthTokenHash = undefined;
    user.resetAuthTokenExpires = undefined;
    user.resetOtpHash = undefined;
    user.resetOtpExpires = undefined;
    user.resetOtpAttempts = 0;
    await user.save();

    res.json({ message: 'Your password has been reset successfully.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
