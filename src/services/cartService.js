const crypto = require('crypto');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } = require('../config/business');
const { roundMoney } = require('../utils/helpers');

// Returns (or creates) the cart that belongs to a customer
const getOrCreateCart = async (customerId) => {
  let cart = await Cart.findOne({ customer: customerId });
  if (!cart) cart = await Cart.create({ customer: customerId, items: [] });
  return cart;
};

// Builds the cart view. Prices always come from the product table, never from the client.
const buildCartSummary = async (cart) => {
  const ids = cart.items.map((i) => i.product);
  const products = await Product.find({ _id: { $in: ids } }).populate('category', 'name');
  const byId = new Map(products.map((p) => [p._id.toString(), p]));

  const items = [];
  const issues = [];
  for (const item of cart.items) {
    const p = byId.get(item.product.toString());
    if (!p || !p.isActive) {
      issues.push({ productId: item.product, message: 'This product is no longer available' });
      continue;
    }
    const lineTotal = roundMoney(p.price * item.quantity);
    if (item.quantity > p.stock) {
      issues.push({ productId: p._id, message: `Only ${p.stock} unit(s) of ${p.name} are in stock` });
    }
    items.push({
      productId: p._id,
      name: p.name,
      category: p.category ? p.category.name : null,
      unitPrice: p.price,
      quantity: item.quantity,
      lineTotal,
    });
  }

  const subtotal = roundMoney(items.reduce((sum, i) => sum + i.lineTotal, 0));
  const shippingFee = items.length === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  return {
    items,
    subtotal,
    shippingFee,
    total: roundMoney(subtotal + shippingFee),
    issues,
  };
};

// Used when a checkout needs a unique order number
const generateOrderNumber = () =>
  `ORD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

module.exports = { getOrCreateCart, buildCartSummary, generateOrderNumber, FREE_SHIPPING_THRESHOLD };
