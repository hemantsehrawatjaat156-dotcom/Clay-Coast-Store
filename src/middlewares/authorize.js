const ApiError = require('../utils/ApiError');

// Role-based access control, e.g. authorize('seller', 'admin')
const authorize = (...roles) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'You need to log in first'));
  if (!roles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to do this'));
  }
  next();
};

module.exports = authorize;
