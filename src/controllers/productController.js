const Product = require('../models/Product');
const Category = require('../models/Category');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { sendSuccess, sendMessage } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/pagination');
const { escapeRegex, pick, findOrFail } = require('../utils/helpers');
const { assertCanManageProduct } = require('../services/accessService');

const PRODUCT_FIELDS = ['name', 'description', 'sku', 'price', 'category', 'lowStockThreshold', 'imageUrl'];

const SORTS = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name: { name: 1 },
  newest: { createdAt: -1 },
};

// Browsing rules: customers see active products only. Sellers see their own products.
// Admins see everything.
const listProducts = async (req, res) => {
  const { category, search, sort, minPrice, maxPrice, seller } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.user.role === 'customer') filter.isActive = true;
  if (req.user.role === 'seller') filter.seller = req.user._id;
  if (req.user.role === 'admin' && seller) filter.seller = seller;

  if (category) filter.category = category;
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }];
  }
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name slug')
      .populate('seller', 'storeName')
      .sort(SORTS[sort] || SORTS.newest)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);
  return sendSuccess(res, products, 200, buildMeta(page, limit, total));
};

const getProduct = async (req, res) => {
  const product = await Product.findById(req.params.id)
    .populate('category', 'name slug')
    .populate('seller', 'storeName');
  if (!product) throw new ApiError(404, 'Product not found');
  if (!product.isActive && req.user.role === 'customer') throw new ApiError(404, 'Product not found');
  if (req.user.role === 'seller') assertCanManageProduct(product, req.user);
  return sendSuccess(res, product);
};

const createProduct = async (req, res) => {
  const body = pick(req.body, [...PRODUCT_FIELDS, 'stock']);
  await findOrFail(Category, body.category, 'Category');

  // Sellers always own what they create. Admins can name the seller.
  let sellerId = req.user._id;
  if (req.user.role === 'admin') {
    if (!req.body.sellerId) throw new ApiError(400, 'sellerId is required when an admin creates a product');
    const seller = await User.findById(req.body.sellerId);
    if (!seller || seller.role !== 'seller') throw new ApiError(400, 'sellerId must belong to a seller');
    sellerId = seller._id;
  }

  // Stock is set on creation only. Later changes go through the inventory routes so they are logged.
  const product = await Product.create({ ...body, seller: sellerId });
  return sendSuccess(res, product, 201);
};

const updateProduct = async (req, res) => {
  const product = await findOrFail(Product, req.params.id, 'Product');
  assertCanManageProduct(product, req.user);

  const updates = pick(req.body, [...PRODUCT_FIELDS, 'isActive']);
  if (updates.category) await findOrFail(Category, updates.category, 'Category');
  Object.assign(product, updates);
  await product.save();
  return sendSuccess(res, product);
};

// Products that customers have already seen are not deleted. They are hidden instead.
const deleteProduct = async (req, res) => {
  const product = await findOrFail(Product, req.params.id, 'Product');
  assertCanManageProduct(product, req.user);
  product.isActive = false;
  await product.save();
  return sendMessage(res, 'Product hidden from the store');
};

module.exports = { listProducts, getProduct, createProduct, updateProduct, deleteProduct };
