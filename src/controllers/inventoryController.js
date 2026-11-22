const Product = require('../models/Product');
const InventoryLog = require('../models/InventoryLog');
const { sendSuccess } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/pagination');
const { findOrFail } = require('../utils/helpers');
const { assertCanManageProduct } = require('../services/accessService');
const { adjustStock } = require('../services/inventoryService');

// Sellers see their own stock. Admins see the whole store.
const scopeFilter = (user) => (user.role === 'seller' ? { seller: user._id } : {});

const listInventory = async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { ...scopeFilter(req.user) };
  if (req.query.lowOnly === 'true') filter.$expr = { $lte: ['$stock', '$lowStockThreshold'] };

  const [products, total] = await Promise.all([
    Product.find(filter).select('name sku stock lowStockThreshold isActive seller').sort({ stock: 1 }).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);
  return sendSuccess(res, products, 200, buildMeta(page, limit, total));
};

const lowStock = async (req, res) => {
  const products = await Product.find({
    ...scopeFilter(req.user),
    $expr: { $lte: ['$stock', '$lowStockThreshold'] },
  }).select('name sku stock lowStockThreshold');
  return sendSuccess(res, products);
};

const changeStock = async (req, res) => {
  const product = await findOrFail(Product, req.params.productId, 'Product');
  assertCanManageProduct(product, req.user);
  const updated = await adjustStock(product, req.body.change, req.user);
  return sendSuccess(res, { productId: updated._id, name: updated.name, stock: updated.stock });
};

const productLogs = async (req, res) => {
  const product = await findOrFail(Product, req.params.productId, 'Product');
  assertCanManageProduct(product, req.user);
  const logs = await InventoryLog.find({ product: product._id }).sort({ createdAt: -1 }).limit(100);
  return sendSuccess(res, logs);
};

module.exports = { listInventory, lowStock, changeStock, productLogs };
