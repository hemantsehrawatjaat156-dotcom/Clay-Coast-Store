// Socket.IO rooms. A user joins their own room when they connect.
const ADMIN_ROOM = 'admins';
const userRoom = (id) => `user:${id}`;

module.exports = { ADMIN_ROOM, userRoom };
