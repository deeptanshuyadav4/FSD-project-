const ExcelJS = require('exceljs');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const Notification = require('../models/Notification');
const nextEmployeeId = require('../utils/employeeId');
const { getTeamEmployeeIds, canAccessEmployee } = require('../utils/access');
const { ApiError, escapeRegex } = require('../utils/helpers');

// Fields an admin may set on an employee. Anything else in req.body is ignored,
// so a client can't, for example, overwrite "user" or "_id".
const EDITABLE = [
  'name', 'email', 'phone', 'gender', 'dateOfBirth', 'address', 'department',
  'designation', 'joiningDate', 'salary', 'status', 'leaveBalance',
];
// Copies only the allowed keys. Empty strings become null so optional
// fields like department or dateOfBirth can be cleared safely.
const pick = (obj, keys) =>
  keys.reduce((acc, k) => (obj[k] !== undefined ? { ...acc, [k]: obj[k] === '' ? null : obj[k] } : acc), {});

// Builds the Mongo filter from query params: ?search=&department=&status=&designation=
const buildFilter = async (req) => {
  const { search, department, status, designation } = req.query;
  const filter = {};
  if (search) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { employeeId: rx }, { designation: rx }];
  }
  if (department) filter.department = department;
  if (status) filter.status = status;
  if (designation) filter.designation = new RegExp(escapeRegex(designation), 'i');

  // Managers only see their own team
  if (req.user.role === 'manager') filter._id = { $in: await getTeamEmployeeIds(req.user) };
  return filter;
};

// GET /api/employees?search=&department=&status=&page=1&limit=10&sort=name
const getEmployees = async (req, res) => {
  const filter = await buildFilter(req);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 100);
  const allowedSorts = ['name', '-name', 'employeeId', '-employeeId', 'joiningDate', '-joiningDate', 'salary', '-salary'];
  const sort = allowedSorts.includes(req.query.sort) ? req.query.sort : 'employeeId';

  const [employees, total] = await Promise.all([
    Employee.find(filter)
      .populate('department', 'name')
      .populate('user', 'role isActive')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit),
    Employee.countDocuments(filter),
  ]);

  res.json({ employees, total, page, pages: Math.ceil(total / limit) || 1 });
};

// GET /api/employees/me
const getMyProfile = async (req, res) => {
  if (!req.user.employee) throw new ApiError(404, 'No employee profile linked to this account');
  const employee = await Employee.findById(req.user.employee).populate({
    path: 'department',
    select: 'name manager',
    populate: { path: 'manager', select: 'name email designation' },
  });
  res.json(employee);
};

// PUT /api/employees/me  — employees may edit only their contact details
const updateMyProfile = async (req, res) => {
  const employee = await Employee.findById(req.user.employee);
  if (!employee) throw new ApiError(404, 'No employee profile linked to this account');
  Object.assign(employee, pick(req.body, ['phone', 'address', 'gender', 'dateOfBirth']));
  await employee.save();
  res.json(employee);
};

// GET /api/employees/:id
const getEmployee = async (req, res) => {
  if (!(await canAccessEmployee(req.user, req.params.id))) {
    throw new ApiError(403, 'You are not allowed to view this employee');
  }
  const employee = await Employee.findById(req.params.id)
    .populate({ path: 'department', select: 'name manager', populate: { path: 'manager', select: 'name' } })
    .populate('user', 'role isActive');
  if (!employee) throw new ApiError(404, 'Employee not found');
  res.json(employee);
};

// POST /api/employees  (admin)
// If "password" is sent, a login account is created too, with the given "role".
const createEmployee = async (req, res) => {
  const data = pick(req.body, EDITABLE);
  data.employeeId = req.body.employeeId || (await nextEmployeeId());

  if (data.department && !(await Department.exists({ _id: data.department }))) {
    throw new ApiError(400, 'Department does not exist');
  }
  if (req.body.password && (await User.exists({ email: data.email }))) {
    throw new ApiError(409, 'A user account with this email already exists');
  }

  const employee = await Employee.create(data);

  if (req.body.password) {
    try {
      const user = await User.create({
        name: employee.name,
        email: employee.email,
        password: req.body.password,
        role: req.body.role || 'employee',
        employee: employee._id,
        isActive: employee.status === 'Active',
      });
      employee.user = user._id;
      await employee.save();
    } catch (err) {
      await employee.deleteOne(); // don't leave a half-created employee behind
      throw err;
    }
  }

  res.status(201).json(await employee.populate('department', 'name'));
};

// PUT /api/employees/:id  (admin)
const updateEmployee = async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new ApiError(404, 'Employee not found');

  const data = pick(req.body, EDITABLE);
  if (data.department && !(await Department.exists({ _id: data.department }))) {
    throw new ApiError(400, 'Department does not exist');
  }
  Object.assign(employee, data);
  await employee.save();

  // Keep the linked login account in sync
  if (employee.user) {
    const user = await User.findById(employee.user);
    if (user) {
      user.name = employee.name;
      user.email = employee.email;
      user.isActive = employee.status === 'Active';
      if (req.body.role) user.role = req.body.role;
      if (req.body.password) user.password = req.body.password;
      await user.save();
    }
  } else if (req.body.password) {
    const user = await User.create({
      name: employee.name,
      email: employee.email,
      password: req.body.password,
      role: req.body.role || 'employee',
      employee: employee._id,
      isActive: employee.status === 'Active',
    });
    employee.user = user._id;
    await employee.save();
  }

  res.json(await employee.populate([{ path: 'department', select: 'name' }, { path: 'user', select: 'role isActive' }]));
};

// DELETE /api/employees/:id  (admin)
// Removes the employee and everything that belongs to them.
const deleteEmployee = async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) throw new ApiError(404, 'Employee not found');
  if (String(employee._id) === String(req.user.employee)) {
    throw new ApiError(400, 'You cannot delete your own employee record');
  }

  await Promise.all([
    Attendance.deleteMany({ employee: employee._id }),
    Leave.deleteMany({ employee: employee._id }),
    Payroll.deleteMany({ employee: employee._id }),
    Department.updateMany({ manager: employee._id }, { manager: null }),
    employee.user ? Notification.deleteMany({ recipient: employee.user }) : null,
    employee.user ? User.findByIdAndDelete(employee.user) : null,
  ]);
  await employee.deleteOne();

  res.json({ message: 'Employee deleted' });
};

// GET /api/employees/export  (admin) — bonus: download employees as an Excel file
const exportEmployees = async (req, res) => {
  const filter = await buildFilter(req);
  const employees = await Employee.find(filter)
    .populate('department', 'name')
    .populate('user', 'role')
    .sort('employeeId');

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'HRMS';
  const sheet = workbook.addWorksheet('Employees');
  sheet.columns = [
    { header: 'Employee ID', key: 'employeeId', width: 14 },
    { header: 'Name', key: 'name', width: 24 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Phone', key: 'phone', width: 14 },
    { header: 'Department', key: 'department', width: 18 },
    { header: 'Designation', key: 'designation', width: 24 },
    { header: 'Role', key: 'role', width: 12 },
    { header: 'Joining Date', key: 'joiningDate', width: 14 },
    { header: 'Basic Salary (₹)', key: 'salary', width: 16 },
    { header: 'Status', key: 'status', width: 10 },
  ];
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4F46E5' } };

  employees.forEach((e) =>
    sheet.addRow({
      employeeId: e.employeeId,
      name: e.name,
      email: e.email,
      phone: e.phone || '',
      department: e.department?.name || '',
      designation: e.designation,
      role: e.user?.role || 'no account',
      joiningDate: e.joiningDate ? e.joiningDate.toISOString().slice(0, 10) : '',
      salary: e.salary,
      status: e.status,
    })
  );

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="employees.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
};

module.exports = {
  getEmployees,
  getMyProfile,
  updateMyProfile,
  getEmployee,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  exportEmployees,
};
