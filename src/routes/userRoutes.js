const express = require('express');
const { body, param } = require('express-validator');
const userController = require('../controllers/userController');
const authenticate = require('../middlewares/authenticate');
const authorize = require('../middlewares/authorize');
const validate = require('../middlewares/validate');

const router = express.Router();
const ROLES = ['customer', 'seller', 'admin'];

router.use(authenticate);

router.get('/me', userController.getMe);
router.patch(
  '/me',
  [body('name').optional().trim().notEmpty(), body('phone').optional().trim(), body('storeName').optional().trim().notEmpty()],
  validate,
  userController.updateMe
);

// Admin only from here down
router.get('/', authorize('admin'), userController.listUsers);

router.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Name is required'),
    body('email').isEmail().withMessage('A valid email is required'),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('role').isIn(ROLES).withMessage('Role must be customer, seller or admin'),
    body('storeName').if(body('role').equals('seller')).trim().notEmpty().withMessage('storeName is required for sellers'),
  ],
  validate,
  userController.createUser
);

router.get('/:id', authorize('admin'), [param('id').isMongoId()], validate, userController.getUser);

router.patch(
  '/:id',
  authorize('admin'),
  [param('id').isMongoId(), body('role').optional().isIn(ROLES).withMessage('Invalid role')],
  validate,
  userController.updateUser
);

module.exports = router;
