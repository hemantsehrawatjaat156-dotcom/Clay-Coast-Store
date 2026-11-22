const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');

// Reads "Authorization: Bearer <access token>" and loads the matching user
const authenticate = async (req, res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    return next(new ApiError(401, 'Access token is missing'));
  }

  // jwt.verify throws for bad or expired tokens. The error handler turns that into a 401.
  const payload = jwt.verify(header.split(' ')[1], config.accessSecret);

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) {
    return next(new ApiError(401, 'User account is not active'));
  }

  req.user = user;
  next();
};

module.exports = authenticate;
