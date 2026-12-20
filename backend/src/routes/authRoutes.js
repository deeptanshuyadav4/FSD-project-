const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/auth');
const c = require('../controllers/authController');

// Slows down password guessing: 20 attempts per 15 minutes per IP
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

const email = body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail({ gmail_remove_dots: false });
const strongPassword = (field) =>
  body(field).isLength({ min: 6 }).withMessage('Password must be at least 6 characters');

router.post(
  '/register',
  authLimiter,
  [body('name').trim().notEmpty().withMessage('Name is required'), email, strongPassword('password')],
  validate,
  c.register
);
router.post(
  '/login',
  authLimiter,
  [email, body('password').notEmpty().withMessage('Password is required')],
  validate,
  c.login
);
router.get('/me', protect, c.getMe);
router.put(
  '/change-password',
  protect,
  [body('currentPassword').notEmpty().withMessage('Current password is required'), strongPassword('newPassword')],
  validate,
  c.changePassword
);
router.post('/forgot-password', authLimiter, [email], validate, c.forgotPassword);
router.post('/reset-password/:token', [strongPassword('password')], validate, c.resetPassword);

module.exports = router;
