const router = require('express').Router();
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam, monthQuery } = require('../validators');
const c = require('../controllers/attendanceController');

router.use(protect);

router.post('/checkin', c.checkIn);
router.post('/checkout', c.checkOut);
router.get('/today', c.getToday);
router.get('/me', monthQuery, validate, c.getMyAttendance);
router.get('/report', authorize('admin', 'manager'), monthQuery, validate, c.getMonthlyReport);
router.get('/', authorize('admin', 'manager'), monthQuery, validate, c.getAttendance);
router.put(
  '/:id',
  authorize('admin'),
  [
    idParam,
    body('checkIn').optional().isISO8601().withMessage('Check-in must be a valid date-time'),
    body('checkOut').optional().isISO8601().withMessage('Check-out must be a valid date-time'),
  ],
  validate,
  c.updateAttendance
);

module.exports = router;
