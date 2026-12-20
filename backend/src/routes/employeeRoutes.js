const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam, employeeRules } = require('../validators');
const c = require('../controllers/employeeController');

router.use(protect); // every employee route needs a logged-in user

// "/me" and "/export" must come before "/:id", or Express would treat them as ids
router.route('/me').get(c.getMyProfile).put(c.updateMyProfile);
router.get('/export', authorize('admin'), c.exportEmployees);

router
  .route('/')
  .get(authorize('admin', 'manager'), c.getEmployees)
  .post(authorize('admin'), employeeRules(), validate, c.createEmployee);

router
  .route('/:id')
  .get(idParam, validate, c.getEmployee)
  .put(authorize('admin'), idParam, employeeRules(true), validate, c.updateEmployee)
  .delete(authorize('admin'), idParam, validate, c.deleteEmployee);

module.exports = router;
