const http = require('http');
const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');
const { initSockets } = require('./sockets');
const registerListeners = require('./events/listeners');

const start = async () => {
    await connectDB();

    // Create HTTP server
    const server = http.createServer(app);

    // Initialize Socket.IO
    initSockets(server);
    registerListeners();

    // Render dynamic port
    const PORT = process.env.PORT || config.port || 5000;

    server.listen(PORT, '0.0.0.0', () => {
        console.log(`Server running on port ${PORT}`);
    });
};

start().catch((err) => {
    console.error('Failed to start the server:', err);
    process.exit(1);
});