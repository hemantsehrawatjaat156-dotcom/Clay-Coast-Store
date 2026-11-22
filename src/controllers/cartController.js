const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const { sendSuccess, sendMessage } = require('../utils/response');
const { getOrCreateCart, buildCartSummary } = require('../services/cartService');
const { MAX_QTY_PER_ITEM } = require('../config/business');

const getCart = async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  return sendSuccess(res, await buildCartSummary(cart));
};

// Adds to the quantity already in the cart
const addItem = async (req, res) => {
  const { productId, quantity } = req.body;
  const product = await Product.findById(productId);
  if (!product || !product.isActive) throw new ApiError(404, 'Product not found');

  const cart = await getOrCreateCart(req.user._id);
  const existing = cart.items.find((i) => i.product.equals(product._id));
  const newQty = (existing ? existing.quantity : 0) + quantity;

  if (newQty > MAX_QTY_PER_ITEM) {
    throw new ApiError(400, `At most ${MAX_QTY_PER_ITEM} units of one product can be added`);
  }
  if (newQty > product.stock) {
    throw new ApiError(409, `Only ${product.stock} unit(s) of ${product.name} are in stock`);
  }

  if (existing) existing.quantity = newQty;
  else cart.items.push({ product: product._id, quantity: newQty });
  await cart.save();

  return sendSuccess(res, await buildCartSummary(cart), 201);
};

// Sets the quantity of one item to an exact value
const updateItem = async (req, res) => {
  const { productId } = req.params;
  const { quantity } = req.body;
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.find((i) => i.product.toString() === productId);
  if (!item) throw new ApiError(404, 'That product is not in your cart');

  const product = await Product.findById(productId);
  if (!product || !product.isActive) throw new ApiError(409, 'This product is no longer available');
  if (quantity > product.stock) {
    throw new ApiError(409, `Only ${product.stock} unit(s) of ${product.name} are in stock`);
  }

  item.quantity = quantity;
  await cart.save();
  return sendSuccess(res, await buildCartSummary(cart));
};

const removeItem = async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  const before = cart.items.length;
  cart.items = cart.items.filter((i) => i.product.toString() !== req.params.productId);
  if (cart.items.length === before) throw new ApiError(404, 'That product is not in your cart');
  await cart.save();
  return sendSuccess(res, await buildCartSummary(cart));
};

const clearCart = async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  await cart.save();
  return sendMessage(res, 'Cart cleared');
};

module.exports = { getCart, addItem, updateItem, removeItem, clearCart };
