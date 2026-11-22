const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config');

const generateAccessToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, config.accessSecret, {
    expiresIn: config.accessExpiresIn,
  });

// jwtid makes every refresh token unique, so rotation always produces a new value
const generateRefreshToken = (user) =>
  jwt.sign({ sub: user._id.toString(), type: 'refresh' }, config.refreshSecret, {
    expiresIn: config.refreshExpiresIn,
    jwtid: crypto.randomUUID(),
  });

// Only a hash of the refresh token is stored in the database
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

module.exports = { generateAccessToken, generateRefreshToken, hashToken };
