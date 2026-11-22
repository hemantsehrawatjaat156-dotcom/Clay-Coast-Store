const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('../config');
const User = require('../models/User');
const { ADMIN_ROOM, userRoom } = require('./rooms');

let io = null;
const getIO = () => io;

const initSockets = (httpServer) => {
  io = new Server(httpServer, { cors: { origin: config.clientOrigin } });

  // Only logged-in users can connect. The access token is sent in the handshake.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('Authentication token is missing'));

      const payload = jwt.verify(token, config.accessSecret);
      const user = await User.findById(payload.sub);
      if (!user || !user.isActive) return next(new Error('User is not allowed to connect'));

      socket.user = user;
      next();
    } catch (err) {
      next(new Error('Invalid or expired token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    // Personal room: order updates, new order alerts for sellers, low-stock alerts for sellers
    socket.join(userRoom(user._id));
    if (user.role === 'admin') socket.join(ADMIN_ROOM);

    socket.emit('connected', { userId: user._id.toString(), role: user.role });
  });

  return io;
};

module.exports = { initSockets, getIO };
