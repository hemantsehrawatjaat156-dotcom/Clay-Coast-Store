const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { sendSuccess, sendMessage } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/pagination');
const { escapeRegex, pick, findOrFail } = require('../utils/helpers');
const { getOrCreateCart } = require('../services/cartService');

const getMe = (req, res) => sendSuccess(res, req.user);

const updateMe = async (req, res) => {
  // Users cannot change their own role or status
  const updates = pick(req.body, ['name', 'phone', 'storeName']);
  const user = await User.findByIdAndUpdate(req.user._id, updates, { returnDocument: 'after', runValidators: true });
  return sendSuccess(res, user);
};

const listUsers = async (req, res) => {
  const { role, search } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (role) filter.role = role;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { email: pattern }, { storeName: pattern }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return sendSuccess(res, users, 200, buildMeta(page, limit, total));
};

const createUser = async (req, res) => {
  const body = pick(req.body, ['name', 'email', 'password', 'role', 'storeName', 'phone']);
  const user = await User.create(body);
  if (user.role === 'customer') await getOrCreateCart(user._id);
  return sendSuccess(res, user, 201);
};

const getUser = async (req, res) => {
  const user = await findOrFail(User, req.params.id, 'User');
  return sendSuccess(res, user);
};

const updateUser = async (req, res) => {
  const isSelf = req.params.id === req.user._id.toString();
  const updates = pick(req.body, ['name', 'role', 'storeName', 'phone', 'isActive']);
  if (isSelf && (updates.role || updates.isActive === false)) {
    throw new ApiError(400, 'You cannot change your own role or deactivate your own account');
  }
  const user = await User.findByIdAndUpdate(req.params.id, updates, { returnDocument: 'after', runValidators: true });
  if (!user) throw new ApiError(404, 'User not found');
  return sendSuccess(res, user);
};

module.exports = { getMe, updateMe, listUsers, createUser, getUser, updateUser };
