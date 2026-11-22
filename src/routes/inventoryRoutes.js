const express = require('express');
const { body, param } = require('express-validator');
const inventoryController = require('../controllers/inventoryController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');

const router = express.Router();

router.use(authenticate, authorize('seller', 'admin'));

router.get('/', inventoryController.listInventory);
router.get('/low-stock', inventoryController.lowStock);

// change is positive to add stock (e.g. a delivery) or negative to remove it (e.g. damaged goods)
router.patch(
  '/products/:productId',
  [
    param('productId').isMongoId(),
    body('change').isInt().custom((v) => v !== 0).withMessage('change must be a non-zero whole number'),
  ],
  validate,
  inventoryController.changeStock
);

router.get('/products/:productId/logs', [param('productId').isMongoId()], validate, inventoryController.productLogs);

module.exports = router;
