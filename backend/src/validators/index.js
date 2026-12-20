// express-validator rule sets, one per request body that needs checking.
// The server never trusts the frontend: every write is validated here.
const { body, param, query } = require('express-validator');

const objectId = (field, label = field) =>
  body(field).optional({ values: 'falsy' }).isMongoId().withMessage(`${label} is not a valid id`);

const idParam = param('id').isMongoId().withMessage('Invalid id in URL');

const employeeRules = (isUpdate = false) => {
  const req = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    req(body('name').trim().notEmpty().withMessage('Name is required')),
    req(body('email').trim().isEmail().withMessage('A valid email is required').normalizeEmail({ gmail_remove_dots: false })),
    body('phone').optional({ values: 'falsy' }).matches(/^[0-9]{10}$/).withMessage('Phone must be a 10 digit number'),
    objectId('department', 'Department'),
    body('salary').optional().isFloat({ min: 0 }).withMessage('Salary must be a positive number').toFloat(),
    body('status').optional().isIn(['Active', 'Inactive']).withMessage('Status must be Active or Inactive'),
    body('joiningDate').optional({ values: 'falsy' }).isISO8601().withMessage('Joining date must be a valid date'),
    body('dateOfBirth').optional({ values: 'falsy' }).isISO8601().withMessage('Date of birth must be a valid date'),
    body('role').optional().isIn(['admin', 'manager', 'employee']).withMessage('Invalid role'),
    body('password').optional({ values: 'falsy' }).isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('leaveBalance.*').optional().isFloat({ min: 0 }).withMessage('Leave balance must be 0 or more'),
  ];
};

const departmentRules = (isUpdate = false) => [
  (isUpdate ? body('name').optional() : body('name')).trim().notEmpty().withMessage('Department name is required'),
  body('description').optional().trim().isLength({ max: 300 }).withMessage('Description is too long'),
  objectId('manager', 'Manager'),
];

const leaveRules = [
  body('leaveType').isIn(['Casual', 'Sick', 'Earned']).withMessage('Leave type must be Casual, Sick or Earned'),
  body('startDate').isISO8601().withMessage('Start date is required'),
  body('endDate').isISO8601().withMessage('End date is required'),
  body('reason').trim().isLength({ min: 3, max: 500 }).withMessage('Reason must be 3–500 characters'),
];

const leaveStatusRules = [
  idParam,
  body('status').isIn(['Approved', 'Rejected']).withMessage('Status must be Approved or Rejected'),
  body('comment').optional().trim().isLength({ max: 300 }),
];

const payrollRules = [
  body('employee').isMongoId().withMessage('Employee is required'),
  body('month').isInt({ min: 1, max: 12 }).withMessage('Month must be 1–12').toInt(),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Year is invalid').toInt(),
  body(['allowances.*', 'deductions.*', 'lopDays', 'basic']).optional().isFloat({ min: 0 }).withMessage('Amounts must be 0 or more').toFloat(),
];

const bulkPayrollRules = [
  body('month').isInt({ min: 1, max: 12 }).withMessage('Month must be 1–12').toInt(),
  body('year').isInt({ min: 2000, max: 2100 }).withMessage('Year is invalid').toInt(),
];

const monthQuery = [
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be 1–12'),
  query('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('Year is invalid'),
];

module.exports = {
  idParam,
  employeeRules,
  departmentRules,
  leaveRules,
  leaveStatusRules,
  payrollRules,
  bulkPayrollRules,
  monthQuery,
};
