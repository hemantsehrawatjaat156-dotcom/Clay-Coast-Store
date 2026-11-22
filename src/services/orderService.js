const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const Product = require('../models/Product');
const ApiError = require('../utils/ApiError');
const { roundMoney } = require('../utils/helpers');
const { reserveStock, restoreStock } = require('./inventoryService');
const { generateOrderNumber } = require('./cartService');
const { appEvents, EVENTS } = require('../events/appEvents');
const { FREE_SHIPPING_THRESHOLD, SHIPPING_FEE, STATUS_TRANSITIONS, CUSTOMER_CANCELLABLE } = require('../config/business');

// Turns the customer's cart into an order
const placeOrder = async (customer, deliveryAddress) => {
  const cart = await Cart.findOne({ customer: customer._id });
  if (!cart || cart.items.length === 0) throw new ApiError(400, 'Your cart is empty');

  // Re-check every product now, because prices and stock can change after items were added
  const products = await Product.find({ _id: { $in: cart.items.map((i) => i.product) } });
  const byId = new Map(products.map((p) => [p._id.toString(), p]));

  const lines = cart.items.map((item) => {
    const p = byId.get(item.product.toString());
    if (!p || !p.isActive) throw new ApiError(409, 'A product in your cart is no longer available');
    return {
      product: p._id,
      seller: p.seller,
      name: p.name,
      unitPrice: p.price,
      quantity: item.quantity,
      lineTotal: roundMoney(p.price * item.quantity),
    };
  });

  // Totals are calculated on the server
  const subtotal = roundMoney(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = roundMoney(subtotal + shippingFee);

  const orderId = new mongoose.Types.ObjectId();
  await reserveStock(
    lines.map((l) => ({ product: l.product, quantity: l.quantity, name: l.name })),
    orderId,
    customer._id
  );

  let order;
  try {
    order = await Order.create({
      _id: orderId,
      orderNumber: generateOrderNumber(),
      customer: customer._id,
      items: lines,
      subtotal,
      shippingFee,
      total,
      deliveryAddress,
      status: 'placed',
      statusHistory: [{ status: 'placed', by: customer._id }],
      payment: {
        method: 'simulated',
        status: 'paid',
        reference: `SIM-${Date.now().toString(36).toUpperCase()}`,
      },
    });
  } catch (err) {
    // The order could not be saved, so give the stock back before failing
    for (const l of lines) {
      await Product.updateOne({ _id: l.product }, { $inc: { stock: l.quantity } });
    }
    throw err;
  }

  await Cart.updateOne({ _id: cart._id }, { $set: { items: [] } });
  appEvents.emit(EVENTS.ORDER_PLACED, { order: order.toJSON(), customerId: customer._id });
  return order;
};

// Moves an order to a new status using the allowed transitions only
const changeStatus = async (order, nextStatus, actor) => {
  const current = order.status;
  if (!STATUS_TRANSITIONS[current].includes(nextStatus)) {
    throw new ApiError(400, `An order cannot move from ${current} to ${nextStatus}`);
  }
  if (nextStatus === 'cancelled') return cancelOrder(order, actor);

  // The update only works if the status is still what we read. This stops two people
  // from changing the same order at the same time.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: current },
    {
      $set: { status: nextStatus },
      $push: { statusHistory: { status: nextStatus, at: new Date(), by: actor._id } },
    },
    { returnDocument: 'after' }
  );
  if (!updated) throw new ApiError(409, 'The order was just updated by someone else. Please refresh and try again.');

  appEvents.emit(EVENTS.ORDER_STATUS_CHANGED, { order: updated.toJSON(), from: current, byId: actor._id });
  return updated;
};

// Cancels an order and gives its stock back. Only works once, even if called twice at the same time.
const cancelOrder = async (order, actor) => {
  const allowedFrom = actor.role === 'customer' ? CUSTOMER_CANCELLABLE : ['placed', 'confirmed'];

  const before = await Order.findOneAndUpdate(
    { _id: order._id, status: { $in: allowedFrom } },
    {
      $set: { status: 'cancelled', cancelledAt: new Date() },
      $push: { statusHistory: { status: 'cancelled', at: new Date(), by: actor._id } },
    },
    { returnDocument: 'before' }
  );
  if (!before) throw new ApiError(409, 'This order can no longer be cancelled');

  await restoreStock(before.items, before._id, actor._id);

  const updated = await Order.findById(before._id);
  appEvents.emit(EVENTS.ORDER_STATUS_CHANGED, { order: updated.toJSON(), from: before.status, byId: actor._id });
  return updated;
};

module.exports = { placeOrder, changeStatus, cancelOrder };
