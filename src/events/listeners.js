const { appEvents, EVENTS } = require('./appEvents');
const { getIO } = require('../sockets');
const { ADMIN_ROOM, userRoom } = require('../sockets/rooms');

// Connects internal events to real-time Socket.IO messages
const registerListeners = () => {
  // A new order: tell the customer, and each seller whose products were bought
  appEvents.on(EVENTS.ORDER_PLACED, ({ order }) => {
    const io = getIO();
    if (!io) return;

    io.to(userRoom(order.customer)).emit('order:placed', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      total: order.total,
    });

    const sellerIds = [...new Set(order.items.map((i) => i.seller.toString()))];
    sellerIds.forEach((sellerId) => {
      const mine = order.items.filter((i) => i.seller.toString() === sellerId);
      io.to(userRoom(sellerId)).emit('order:new', {
        orderId: order.id,
        orderNumber: order.orderNumber,
        items: mine.map((i) => ({ name: i.name, quantity: i.quantity, lineTotal: i.lineTotal })),
      });
    });
  });

  // A status change: tell the customer
  appEvents.on(EVENTS.ORDER_STATUS_CHANGED, ({ order, from }) => {
    const io = getIO();
    if (!io) return;
    io.to(userRoom(order.customer)).emit('order:status', {
      orderId: order.id,
      orderNumber: order.orderNumber,
      from,
      to: order.status,
    });
  });

  // Low stock: tell the seller and the admins
  appEvents.on(EVENTS.STOCK_LOW, (payload) => {
    const io = getIO();
    if (!io) return;
    const alert = { productId: payload.productId, name: payload.name, stock: payload.stock, threshold: payload.threshold };
    io.to(userRoom(payload.seller)).emit('stock:low', alert);
    io.to(ADMIN_ROOM).emit('stock:low', alert);
  });
};

module.exports = registerListeners;
