const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam, leaveRules, leaveStatusRules } = require('../validators');
const c = require('../controllers/leaveController');

router.use(protect);

router.post('/', leaveRules, validate, c.applyLeave);
router.get('/me', c.getMyLeaves);
router.get('/', authorize('admin', 'manager'), c.getLeaves);
router.put('/:id/status', authorize('admin', 'manager'), leaveStatusRules, validate, c.updateLeaveStatus);
router.put('/:id/cancel', idParam, validate, c.cancelLeave);

module.exports = router;
