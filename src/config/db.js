const os = require('os');
const mongoose = require('mongoose');
const config = require('./index');

const connectDB = async (uri = config.mongoUri) => {
  // The MongoDB driver loads "os" with a dynamic import(), which breaks under Jest.
  // Passing the module in directly works in Jest and in normal Node.
  await mongoose.connect(uri, { runtimeAdapters: { os } });
  if (process.env.NODE_ENV !== 'test') console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
};

module.exports = connectDB;
