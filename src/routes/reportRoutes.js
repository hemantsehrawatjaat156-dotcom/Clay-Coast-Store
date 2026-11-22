const express = require('express');
const { query } = require('express-validator');
const reportController = require('../controllers/reportController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');

const router = express.Router();

router.use(authenticate);

router.get(
  '/sales',
  authorize('seller', 'admin'),
  [query('from').optional().isISO8601(), query('to').optional().isISO8601()],
  validate,
  reportController.salesSummary
);

router.get(
  '/best-sellers',
  authorize('seller', 'admin'),
  [query('limit').optional().isInt({ min: 1, max: 50 })],
  validate,
  reportController.bestSellers
);

router.get('/inventory', authorize('seller', 'admin'), reportController.inventorySummary);

router.get('/order-status', authorize('admin'), reportController.orderStatusBreakdown);

module.exports = router;
