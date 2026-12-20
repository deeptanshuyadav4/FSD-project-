const router = require('express').Router();
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam, departmentRules } = require('../validators');
const c = require('../controllers/departmentController');

router.use(protect);

router
  .route('/')
  .get(c.getDepartments)
  .post(authorize('admin'), departmentRules(), validate, c.createDepartment);

router
  .route('/:id')
  .get(idParam, validate, c.getDepartment)
  .put(authorize('admin'), idParam, departmentRules(true), validate, c.updateDepartment)
  .delete(authorize('admin'), idParam, validate, c.deleteDepartment);

module.exports = router;
