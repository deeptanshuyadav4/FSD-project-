const Payroll = require('../models/Payroll');
const Employee = require('../models/Employee');
const { notify } = require('../utils/access');
const { ApiError, round2 } = require('../utils/helpers');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/*
  Salary calculation. Any value sent in the request overrides the default.
    HRA  (house rent allowance)  = 40% of basic
    DA   (dearness allowance)    = 10% of basic
    PF   (provident fund)        = 12% of basic
    Tax  (professional tax)      = ₹200 when gross > ₹15,000
    LOP  (loss of pay)           = basic / 30 × unpaid days
    Gross = basic + allowances,  Net = gross − deductions
*/
const calculateSalary = (basic, input = {}) => {
  const a = input.allowances || {};
  const d = input.deductions || {};
  const lopDays = Number(input.lopDays) || 0;

  const allowances = {
    hra: round2(a.hra ?? basic * 0.4),
    da: round2(a.da ?? basic * 0.1),
    other: round2(a.other ?? 0),
  };
  const grossEarnings = round2(basic + allowances.hra + allowances.da + allowances.other);

  const deductions = {
    pf: round2(d.pf ?? basic * 0.12),
    tax: round2(d.tax ?? (grossEarnings > 15000 ? 200 : 0)),
    lop: round2((basic / 30) * lopDays),
    other: round2(d.other ?? 0),
  };
  const totalDeductions = round2(deductions.pf + deductions.tax + deductions.lop + deductions.other);
  const netPay = round2(Math.max(grossEarnings - totalDeductions, 0));

  return { basic: round2(basic), allowances, deductions, lopDays, grossEarnings, totalDeductions, netPay };
};

const loadEmployee = async (id) => {
  const employee = await Employee.findById(id);
  if (!employee) throw new ApiError(404, 'Employee not found');
  return employee;
};

// POST /api/payroll/preview  (admin) — calculate without saving, used by the form
const previewPayroll = async (req, res) => {
  const employee = await loadEmployee(req.body.employee);
  const basic = req.body.basic ?? employee.salary;
  res.json(calculateSalary(basic, req.body));
};

// POST /api/payroll  (admin) — generate one salary slip
const createPayroll = async (req, res) => {
  const { month, year } = req.body;
  const employee = await loadEmployee(req.body.employee);
  const basic = req.body.basic ?? employee.salary;
  if (!basic) throw new ApiError(400, `${employee.name} has no salary defined`);

  if (await Payroll.exists({ employee: employee._id, month, year })) {
    throw new ApiError(409, `Payroll for ${MONTHS[month - 1]} ${year} already exists for ${employee.name}`);
  }

  const payroll = await Payroll.create({ employee: employee._id, month, year, ...calculateSalary(basic, req.body) });
  await notify(employee.user, `Your salary slip for ${MONTHS[month - 1]} ${year} is ready`, '/payroll');
  res.status(201).json(await payroll.populate('employee', 'employeeId name designation'));
};

// POST /api/payroll/generate-all  (admin) — slips for every active employee for a month.
// Employees who already have a slip for that month are skipped.
const generateAll = async (req, res) => {
  const { month, year } = req.body;
  const employees = await Employee.find({ status: 'Active', salary: { $gt: 0 } });
  const existing = await Payroll.find({ month, year }).distinct('employee');
  const done = new Set(existing.map(String));

  const toCreate = employees.filter((e) => !done.has(String(e._id)));
  const created = await Payroll.insertMany(
    toCreate.map((e) => ({ employee: e._id, month, year, ...calculateSalary(e.salary) }))
  );
  await Promise.all(toCreate.map((e) => notify(e.user, `Your salary slip for ${MONTHS[month - 1]} ${year} is ready`, '/payroll')));

  res.status(201).json({ created: created.length, skipped: employees.length - toCreate.length });
};

// GET /api/payroll?month=&year=&employee=
// Admin sees all slips; everyone else only their own.
const getPayrolls = async (req, res) => {
  const filter = {};
  if (req.user.role === 'admin') {
    if (req.query.employee) filter.employee = req.query.employee;
  } else {
    filter.employee = req.user.employee || null;
  }
  if (req.query.month) filter.month = +req.query.month;
  if (req.query.year) filter.year = +req.query.year;

  const payrolls = await Payroll.find(filter)
    .populate('employee', 'employeeId name designation')
    .sort({ year: -1, month: -1, createdAt: -1 })
    .limit(500);
  res.json(payrolls);
};

// GET /api/payroll/:id — one salary slip (admin or the slip's owner)
const getPayroll = async (req, res) => {
  const payroll = await Payroll.findById(req.params.id).populate({
    path: 'employee',
    select: 'employeeId name email designation joiningDate department',
    populate: { path: 'department', select: 'name' },
  });
  if (!payroll) throw new ApiError(404, 'Payroll record not found');
  if (req.user.role !== 'admin' && String(payroll.employee._id) !== String(req.user.employee)) {
    throw new ApiError(403, 'You can only view your own salary slips');
  }
  res.json(payroll);
};

// PUT /api/payroll/:id  (admin) — recalculate with new values (only before it is paid)
const updatePayroll = async (req, res) => {
  const payroll = await Payroll.findById(req.params.id);
  if (!payroll) throw new ApiError(404, 'Payroll record not found');
  if (payroll.status === 'Paid') throw new ApiError(400, 'A paid salary slip cannot be edited');

  const merged = {
    allowances: { ...payroll.allowances.toObject(), ...req.body.allowances },
    deductions: { ...payroll.deductions.toObject(), ...req.body.deductions },
    lopDays: req.body.lopDays ?? payroll.lopDays,
  };
  Object.assign(payroll, calculateSalary(req.body.basic ?? payroll.basic, merged));
  await payroll.save();
  res.json(await payroll.populate('employee', 'employeeId name designation'));
};

// PUT /api/payroll/:id/pay  (admin)
const markPaid = async (req, res) => {
  const payroll = await Payroll.findById(req.params.id).populate('employee', 'employeeId name designation user');
  if (!payroll) throw new ApiError(404, 'Payroll record not found');
  if (payroll.status === 'Paid') throw new ApiError(400, 'Already marked as paid');
  payroll.status = 'Paid';
  payroll.paidOn = new Date();
  await payroll.save();
  await notify(payroll.employee.user, `Salary for ${MONTHS[payroll.month - 1]} ${payroll.year} has been paid`, '/payroll');
  res.json(payroll);
};

// DELETE /api/payroll/:id  (admin)
const deletePayroll = async (req, res) => {
  const payroll = await Payroll.findById(req.params.id);
  if (!payroll) throw new ApiError(404, 'Payroll record not found');
  if (payroll.status === 'Paid') throw new ApiError(400, 'A paid salary slip cannot be deleted');
  await payroll.deleteOne();
  res.json({ message: 'Payroll record deleted' });
};

module.exports = {
  calculateSalary,
  previewPayroll,
  createPayroll,
  generateAll,
  getPayrolls,
  getPayroll,
  updatePayroll,
  markPaid,
  deletePayroll,
};
