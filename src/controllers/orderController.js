const Order = require('../models/Order');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { getPagination, buildMeta } = require('../utils/pagination');
const { findOrFail, pick } = require('../utils/helpers');
const { assertCanViewOrder, assertCanManageOrder, sellerView } = require('../services/accessService');
const { placeOrder, changeStatus, cancelOrder } = require('../services/orderService');

// Shows the order in the right form for the person asking
const presentOrder = (order, user) => {
  if (user.role === 'seller') return sellerView(order, user._id);
  return order.toJSON();
};

const checkout = async (req, res) => {
  const address = pick(req.body.deliveryAddress, ['fullName', 'phone', 'line1', 'line2', 'city', 'state', 'postalCode', 'country']);
  const order = await placeOrder(req.user, address);
  return sendSuccess(res, order.toJSON(), 201);
};

const listOrders = async (req, res) => {
  const { status } = req.query;
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.user.role === 'customer') filter.customer = req.user._id;
  if (req.user.role === 'seller') filter['items.seller'] = req.user._id;
  if (status) filter.status = status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  const data = orders.map((o) => presentOrder(o, req.user));
  return sendSuccess(res, data, 200, buildMeta(page, limit, total));
};

const getOrder = async (req, res) => {
  const order = await findOrFail(Order, req.params.id, 'Order');
  assertCanViewOrder(order, req.user);
  return sendSuccess(res, presentOrder(order, req.user));
};

// A simple invoice built from the stored order snapshot
const getInvoice = async (req, res) => {
  const order = await findOrFail(Order, req.params.id, 'Order');
  assertCanViewOrder(order, req.user);
  if (req.user.role === 'seller') {
    const lines = order.items
      .filter((i) => i.seller.equals(req.user._id))
      .map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
      }));
    const subtotal = lines.reduce((sum, i) => sum + i.lineTotal, 0);
    return sendSuccess(res, {
      invoiceNumber: `INV-${order.orderNumber}`,
      orderNumber: order.orderNumber,
      issuedAt: order.createdAt,
      lines,
      subtotal,
      payment: { method: 'simulated', status: 'paid' },
      note: 'Payment is simulated for this academic project.',
    });
  }
  return sendSuccess(res, {
    invoiceNumber: `INV-${order.orderNumber}`,
    orderNumber: order.orderNumber,
    issuedAt: order.createdAt,
    billedTo: order.deliveryAddress,
    lines: order.items.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    subtotal: order.subtotal,
    shippingFee: order.shippingFee,
    total: order.total,
    payment: { method: order.payment.method, status: order.payment.status, reference: order.payment.reference },
    note: 'Payment is simulated for this academic project.',
  });
};

const updateStatus = async (req, res) => {
  const order = await findOrFail(Order, req.params.id, 'Order');
  assertCanViewOrder(order, req.user);
  assertCanManageOrder(order, req.user);
  const updated = await changeStatus(order, req.body.status, req.user);
  return sendSuccess(res, presentOrder(updated, req.user));
};

const cancel = async (req, res) => {
  const order = await findOrFail(Order, req.params.id, 'Order');
  assertCanViewOrder(order, req.user);
  assertCanManageOrder(order, req.user);
  if (req.user.role === 'customer' && order.status !== 'placed' && order.status !== 'confirmed') {
    throw new ApiError(409, 'This order has already been packed and can no longer be cancelled');
  }
  const updated = await cancelOrder(order, req.user);
  return sendSuccess(res, presentOrder(updated, req.user));
};

module.exports = { checkout, listOrders, getOrder, getInvoice, updateStatus, cancel };
