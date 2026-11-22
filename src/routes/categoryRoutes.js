const express = require('express');
const { body, param } = require('express-validator');
const categoryController = require('../controllers/categoryController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');

const router = express.Router();

router.use(authenticate);

router.get('/', categoryController.listCategories);
router.get('/:id', [param('id').isMongoId()], validate, categoryController.getCategory);

router.post(
  '/',
  authorize('admin'),
  [body('name').trim().notEmpty().withMessage('Category name is required')],
  validate,
  categoryController.createCategory
);

router.patch(
  '/:id',
  authorize('admin'),
  [param('id').isMongoId(), body('name').optional().trim().notEmpty()],
  validate,
  categoryController.updateCategory
);

router.delete('/:id', authorize('admin'), [param('id').isMongoId()], validate, categoryController.deleteCategory);

module.exports = router;
