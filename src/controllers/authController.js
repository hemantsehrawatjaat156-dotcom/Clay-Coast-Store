const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { sendSuccess, sendMessage } = require('../utils/response');
const { generateAccessToken, generateRefreshToken, hashToken } = require('../services/tokenService');
const { getOrCreateCart } = require('../services/cartService');

const issueTokens = async (user) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  await User.updateOne({ _id: user._id }, { refreshTokenHash: hashToken(refreshToken) });
  return { accessToken, refreshToken };
};

// Customers and sellers can sign up. Admins are created by another admin.
const register = async (req, res) => {
  const { name, email, password, role, storeName, phone } = req.body;
  const user = await User.create({
    name,
    email,
    password,
    role: role || 'customer',
    storeName: role === 'seller' ? storeName : undefined,
    phone,
  });
  if (user.role === 'customer') await getOrCreateCart(user._id);

  const tokens = await issueTokens(user);
  return sendSuccess(res, { user, ...tokens }, 201);
};

const login = async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select('+password');
  // Same message for a wrong email or a wrong password
  if (!user || !(await user.comparePassword(req.body.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'This account has been disabled');

  const tokens = await issueTokens(user);
  return sendSuccess(res, { user, ...tokens });
};

const refresh = async (req, res) => {
  let payload;
  try {
    payload = jwt.verify(req.body.refreshToken, config.refreshSecret);
  } catch (err) {
    throw new ApiError(401, 'Refresh token is invalid or has expired');
  }

  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash || user.refreshTokenHash !== hashToken(req.body.refreshToken)) {
    throw new ApiError(401, 'Refresh token has been revoked');
  }

  // Rotation: the old refresh token stops working as soon as a new one is issued
  const tokens = await issueTokens(user);
  return sendSuccess(res, tokens);
};

const logout = async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $unset: { refreshTokenHash: 1 } });
  return sendMessage(res, 'Logged out successfully');
};

module.exports = { register, login, refresh, logout };
