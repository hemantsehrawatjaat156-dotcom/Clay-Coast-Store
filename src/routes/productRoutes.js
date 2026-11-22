const express = require('express');
const { body, param, query } = require('express-validator');
const productController = require('../controllers/productController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  [
    query('sort').optional().isIn(['price_asc', 'price_desc', 'name', 'newest']).withMessage('Invalid sort option'),
    query('minPrice').optional().isFloat({ min: 0 }),
    query('maxPrice').optional().isFloat({ min: 0 }),
    query('category').optional().isMongoId(),
  ],
  validate,
  productController.listProducts
);

router.get('/:id', [param('id').isMongoId()], validate, productController.getProduct);

router.post(
  '/',
  authorize('seller', 'admin'),
  [
    body('name').trim().notEmpty().withMessage('Product name is required'),
    body('price').isFloat({ gt: 0 }).withMessage('Price must be greater than zero'),
    body('category').isMongoId().withMessage('A valid category id is required'),
    body('stock').isInt({ min: 0 }).withMessage('Stock must be a whole number, zero or more'),
    body('sku').optional().trim().notEmpty(),
    body('lowStockThreshold').optional().isInt({ min: 0 }),
    body('sellerId').optional().isMongoId(),
  ],
  validate,
  productController.createProduct
);

router.patch(
  '/:id',
  authorize('seller', 'admin'),
  [
    param('id').isMongoId(),
    body('price').optional().isFloat({ gt: 0 }).withMessage('Price must be greater than zero'),
    body('category').optional().isMongoId(),
    body('isActive').optional().isBoolean(),
  ],
  validate,
  productController.updateProduct
);

router.delete('/:id', authorize('seller', 'admin'), [param('id').isMongoId()], validate, productController.deleteProduct);

module.exports = router;
