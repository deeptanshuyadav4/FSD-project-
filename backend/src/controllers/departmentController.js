const Department = require('../models/Department');
const Employee = require('../models/Employee');
const User = require('../models/User');
const { ApiError } = require('../utils/helpers');

// When someone is made a department manager, give their login the "manager"
// role (admins keep "admin") so they can see their team and approve leave.
const promoteToManager = async (employeeId) => {
  if (!employeeId) return;
  const employee = await Employee.findById(employeeId);
  if (!employee) throw new ApiError(400, 'Selected manager does not exist');
  if (employee.user) {
    await User.updateOne({ _id: employee.user, role: 'employee' }, { role: 'manager' });
  }
};

// GET /api/departments — every department with its manager and head-count
const getDepartments = async (req, res) => {
  const [departments, counts] = await Promise.all([
    Department.find().populate('manager', 'name employeeId designation').sort('name').lean(),
    Employee.aggregate([{ $group: { _id: '$department', count: { $sum: 1 } } }]),
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  res.json(departments.map((d) => ({ ...d, employeeCount: countMap[String(d._id)] || 0 })));
};

// GET /api/departments/:id — department plus its employees ("view employees department-wise")
const getDepartment = async (req, res) => {
  const department = await Department.findById(req.params.id).populate('manager', 'name employeeId designation email');
  if (!department) throw new ApiError(404, 'Department not found');

  // Employees can only see the department summary, not the full staff list
  const employees =
    req.user.role === 'employee'
      ? []
      : await Employee.find({ department: department._id })
          .select('employeeId name email designation status')
          .sort('name');

  res.json({ department, employees });
};

// POST /api/departments  (admin)
const createDepartment = async (req, res) => {
  const { name, description, manager } = req.body;
  await promoteToManager(manager);
  const department = await Department.create({ name, description, manager: manager || null });
  res.status(201).json(await department.populate('manager', 'name employeeId designation'));
};

// PUT /api/departments/:id  (admin)
const updateDepartment = async (req, res) => {
  const department = await Department.findById(req.params.id);
  if (!department) throw new ApiError(404, 'Department not found');

  const { name, description, manager } = req.body;
  if (name !== undefined) department.name = name;
  if (description !== undefined) department.description = description;
  if (manager !== undefined) {
    await promoteToManager(manager);
    department.manager = manager || null;
    // A manager should belong to the department they manage
    if (manager) await Employee.updateOne({ _id: manager, department: null }, { department: department._id });
  }
  await department.save();
  res.json(await department.populate('manager', 'name employeeId designation'));
};

// DELETE /api/departments/:id  (admin) — employees are kept, just unassigned
const deleteDepartment = async (req, res) => {
  const department = await Department.findById(req.params.id);
  if (!department) throw new ApiError(404, 'Department not found');
  await Employee.updateMany({ department: department._id }, { department: null });
  await department.deleteOne();
  res.json({ message: 'Department deleted' });
};

module.exports = { getDepartments, getDepartment, createDepartment, updateDepartment, deleteDepartment };
