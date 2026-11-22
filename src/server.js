const http = require('http');
const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');
const { initSockets } = require('./sockets');
const registerListeners = require('./events/listeners');

const start = async () => {
  await connectDB();

  // Socket.IO runs on the same HTTP server as Express
  const server = http.createServer(app);
  initSockets(server);
  registerListeners();

  server.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });
};

start().catch((err) => {
  console.error('Failed to start the server:', err);
  process.exit(1);
});
