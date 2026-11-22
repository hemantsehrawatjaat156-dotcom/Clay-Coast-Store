const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const { sendSuccess } = require('../utils/response');

// Orders that count as real sales (cancelled orders are left out)
const SALE_STATUSES = ['placed', 'confirmed', 'packed', 'shipped', 'delivered'];

// Sales per day. Admins see the whole store. Sellers see only their own products.
const salesSummary = async (req, res) => {
  const { from, to } = req.query;
  const match = { status: { $in: SALE_STATUSES } };
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }

  let data;
  if (req.user.role === 'seller') {
    // Aggregation: break orders into items, keep only this seller's items, then group by day
    data = await Order.aggregate([
      { $match: match },
      { $unwind: '$items' },
      { $match: { 'items.seller': new mongoose.Types.ObjectId(req.user._id) } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$items.lineTotal' },
          unitsSold: { $sum: '$items.quantity' },
          orderIds: { $addToSet: '$_id' },
        },
      },
      { $project: { _id: 0, date: '$_id', revenue: 1, unitsSold: 1, orders: { $size: '$orderIds' } } },
      { $sort: { date: 1 } },
    ]);
  } else {
    // Aggregation: one document per order, grouped by day
    data = await Order.aggregate([
      { $match: match },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
      { $project: { _id: 0, date: '$_id', revenue: 1, orders: 1 } },
      { $sort: { date: 1 } },
    ]);
  }

  const totalRevenue = Math.round(data.reduce((sum, d) => sum + d.revenue, 0) * 100) / 100;
  return sendSuccess(res, { totalRevenue, days: data });
};

// Best-selling products by units sold
const bestSellers = async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 5, 50);
  const match = { status: { $in: SALE_STATUSES } };

  const pipeline = [{ $match: match }, { $unwind: '$items' }];
  if (req.user.role === 'seller') {
    pipeline.push({ $match: { 'items.seller': new mongoose.Types.ObjectId(req.user._id) } });
  }
  pipeline.push(
    {
      $group: {
        _id: '$items.product',
        name: { $first: '$items.name' },
        unitsSold: { $sum: '$items.quantity' },
        revenue: { $sum: '$items.lineTotal' },
      },
    },
    { $sort: { unitsSold: -1, revenue: -1 } },
    { $limit: limit },
    { $project: { _id: 0, productId: '$_id', name: 1, unitsSold: 1, revenue: 1 } }
  );

  const data = await Order.aggregate(pipeline);
  return sendSuccess(res, data);
};

// Stock and stock value grouped by category
const inventorySummary = async (req, res) => {
  const match = req.user.role === 'seller' ? { seller: new mongoose.Types.ObjectId(req.user._id) } : {};

  const data = await Product.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$category',
        productCount: { $sum: 1 },
        unitsInStock: { $sum: '$stock' },
        stockValue: { $sum: { $multiply: ['$stock', '$price'] } },
        lowStockCount: { $sum: { $cond: [{ $lte: ['$stock', '$lowStockThreshold'] }, 1, 0] } },
      },
    },
    { $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'category' } },
    { $unwind: '$category' },
    {
      $project: {
        _id: 0,
        categoryId: '$_id',
        category: '$category.name',
        productCount: 1,
        unitsInStock: 1,
        stockValue: { $round: ['$stockValue', 2] },
        lowStockCount: 1,
      },
    },
    { $sort: { category: 1 } },
  ]);
  return sendSuccess(res, data);
};

// Count of orders by status (admin only)
const orderStatusBreakdown = async (req, res) => {
  const data = await Order.aggregate([
    { $group: { _id: '$status', orders: { $sum: 1 }, value: { $sum: '$total' } } },
    { $project: { _id: 0, status: '$_id', orders: 1, value: { $round: ['$value', 2] } } },
    { $sort: { orders: -1 } },
  ]);
  return sendSuccess(res, data);
};

module.exports = { salesSummary, bestSellers, inventorySummary, orderStatusBreakdown };
