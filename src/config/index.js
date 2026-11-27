require('dotenv').config({ quiet: true });

const config = {
  port: process.env.PORT || 5000,
  mongoUri:
    process.env.MONGO_URI ||
    (process.env.NODE_ENV === 'production' ? undefined : 'mongodb://127.0.0.1:27017/ecommerce_inventory'),
  accessSecret: process.env.JWT_ACCESS_SECRET,
  refreshSecret: process.env.JWT_REFRESH_SECRET,
  accessExpiresIn: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshExpiresIn: process.env.REFRESH_TOKEN_TTL || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || '*',
  bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || 10,
};

if (!config.accessSecret || !config.refreshSecret) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in the environment (see .env.example)');
}

if (process.env.NODE_ENV === 'production' && !config.mongoUri) {
  throw new Error('MONGO_URI must be set in the production environment');
}

module.exports = config;
