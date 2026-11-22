const express = require('express');
const { body, param, query } = require('express-validator');
const orderController = require('../controllers/orderController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');

const router = express.Router();

const ADDRESS_RULES = [
  body('deliveryAddress').isObject().withMessage('deliveryAddress is required'),
  body('deliveryAddress.fullName').trim().notEmpty().withMessage('Full name is required'),
  body('deliveryAddress.phone').trim().notEmpty().withMessage('Phone is required'),
  body('deliveryAddress.line1').trim().notEmpty().withMessage('Address line 1 is required'),
  body('deliveryAddress.city').trim().notEmpty().withMessage('City is required'),
  body('deliveryAddress.state').trim().notEmpty().withMessage('State is required'),
  body('deliveryAddress.postalCode').trim().notEmpty().withMessage('Postal code is required'),
];

router.use(authenticate);

// Checkout: only customers
router.post('/', authorize('customer'), ADDRESS_RULES, validate, orderController.checkout);

router.get(
  '/',
  [query('status').optional().isIn(['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'])],
  validate,
  orderController.listOrders
);

router.get('/:id', [param('id').isMongoId()], validate, orderController.getOrder);
router.get('/:id/invoice', [param('id').isMongoId()], validate, orderController.getInvoice);

// Sellers and admins move orders through the flow
router.patch(
  '/:id/status',
  authorize('seller', 'admin'),
  [
    param('id').isMongoId(),
    body('status')
      .isIn(['confirmed', 'packed', 'shipped', 'delivered', 'cancelled'])
      .withMessage('status must be confirmed, packed, shipped, delivered or cancelled'),
  ],
  validate,
  orderController.updateStatus
);

// Cancel: customers (own orders), sellers and admins
router.post('/:id/cancel', authorize('customer', 'seller', 'admin'), [param('id').isMongoId()], validate, orderController.cancel);

module.exports = router;
