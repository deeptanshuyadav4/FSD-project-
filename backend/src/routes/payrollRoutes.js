const router = require('express').Router();
const { body } = require('express-validator');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam, payrollRules, bulkPayrollRules, monthQuery } = require('../validators');
const c = require('../controllers/payrollController');

router.use(protect);

const admin = authorize('admin');
const amountRules = body(['allowances.*', 'deductions.*', 'lopDays', 'basic'])
  .optional()
  .isFloat({ min: 0 })
  .withMessage('Amounts must be 0 or more')
  .toFloat();

router.post('/preview', admin, [body('employee').isMongoId().withMessage('Employee is required'), amountRules], validate, c.previewPayroll);
router.post('/generate-all', admin, bulkPayrollRules, validate, c.generateAll);

router.route('/').get(monthQuery, validate, c.getPayrolls).post(admin, payrollRules, validate, c.createPayroll);

router.put('/:id/pay', admin, idParam, validate, c.markPaid);
router
  .route('/:id')
  .get(idParam, validate, c.getPayroll)
  .put(admin, idParam, amountRules, validate, c.updatePayroll)
  .delete(admin, idParam, validate, c.deletePayroll);

module.exports = router;
