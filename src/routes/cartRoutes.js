const express = require('express');
const { body, param } = require('express-validator');
const cartController = require('../controllers/cartController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');

const router = express.Router();

router.use(authenticate, authorize('customer'));

router.get('/', cartController.getCart);

router.post(
  '/items',
  [
    body('productId').isMongoId().withMessage('A valid productId is required'),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  ],
  validate,
  cartController.addItem
);

router.patch(
  '/items/:productId',
  [
    param('productId').isMongoId(),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  ],
  validate,
  cartController.updateItem
);

router.delete('/items/:productId', [param('productId').isMongoId()], validate, cartController.removeItem);
router.delete('/', cartController.clearCart);

module.exports = router;
