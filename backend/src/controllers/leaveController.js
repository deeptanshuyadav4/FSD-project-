const Leave = require('../models/Leave');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const { scopeFilter, canAccessEmployee, notify, notifyAdmins } = require('../utils/access');
const { ApiError, countWorkingDays } = require('../utils/helpers');

const balanceKey = (leaveType) => leaveType.toLowerCase(); // "Casual" -> "casual"

const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// POST /api/leaves — apply for leave
const applyLeave = async (req, res) => {
  if (!req.user.employee) throw new ApiError(400, 'No employee profile is linked to your account');
  const employee = await Employee.findById(req.user.employee);

  const { leaveType, reason } = req.body;
  const startDate = new Date(req.body.startDate);
  const endDate = new Date(req.body.endDate);
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);

  if (endDate < startDate) throw new ApiError(400, 'End date cannot be before start date');

  // Sick leave can be applied up to 7 days after the fact; others must be today or later
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const earliest = new Date(today);
  if (leaveType === 'Sick') earliest.setDate(earliest.getDate() - 7);
  if (startDate < earliest) {
    throw new ApiError(400, leaveType === 'Sick' ? 'Sick leave can only be backdated up to 7 days' : 'Leave cannot start in the past');
  }

  // Only weekdays count towards the leave
  const days = countWorkingDays(startDate, endDate);
  if (days === 0) throw new ApiError(400, 'The selected dates contain no working days');

  // No overlapping pending/approved leave
  const overlap = await Leave.exists({
    employee: employee._id,
    status: { $in: ['Pending', 'Approved'] },
    startDate: { $lte: endDate },
    endDate: { $gte: startDate },
  });
  if (overlap) throw new ApiError(400, 'You already have a leave request for some of these dates');

  // Balance must cover this request plus anything already pending of the same type
  const pending = await Leave.aggregate([
    { $match: { employee: employee._id, leaveType, status: 'Pending' } },
    { $group: { _id: null, days: { $sum: '$days' } } },
  ]);
  const available = employee.leaveBalance[balanceKey(leaveType)] - (pending[0]?.days || 0);
  if (days > available) {
    throw new ApiError(400, `Not enough ${leaveType} leave. Available: ${available} day(s), requested: ${days}`);
  }

  const leave = await Leave.create({ employee: employee._id, leaveType, startDate, endDate, days, reason });

  // Tell the department manager (or the admins if there is none, or if the
  // applicant is the manager themselves)
  const message = `${employee.name} applied for ${days} day(s) of ${leaveType} leave from ${formatDate(startDate)}`;
  const department = employee.department ? await Department.findById(employee.department).populate('manager', 'user') : null;
  const manager = department?.manager;
  if (manager?.user && String(manager._id) !== String(employee._id)) await notify(manager.user, message, '/leaves/approvals');
  else await notifyAdmins(message, '/leaves/approvals');

  res.status(201).json(leave);
};

// GET /api/leaves/me — own leave history and current balance
const getMyLeaves = async (req, res) => {
  const [leaves, employee] = await Promise.all([
    Leave.find({ employee: req.user.employee || null }).populate('reviewedBy', 'name').sort('-createdAt'),
    Employee.findById(req.user.employee).select('leaveBalance'),
  ]);
  res.json({ leaves, balance: employee?.leaveBalance || { casual: 0, sick: 0, earned: 0 } });
};

// GET /api/leaves?status=Pending — requests the user can review
// Admin: everyone. Manager: their team (not their own requests).
const getLeaves = async (req, res) => {
  const filter = await scopeFilter(req.user, { includeSelf: false });
  if (req.query.status) filter.status = req.query.status;
  if (req.query.leaveType) filter.leaveType = req.query.leaveType;

  const leaves = await Leave.find(filter)
    .populate({ path: 'employee', select: 'employeeId name designation department', populate: { path: 'department', select: 'name' } })
    .populate('reviewedBy', 'name')
    .sort('-createdAt')
    .limit(500);
  res.json(leaves);
};

// PUT /api/leaves/:id/status — approve or reject  { status, comment }
const updateLeaveStatus = async (req, res) => {
  const leave = await Leave.findById(req.params.id).populate('employee');
  if (!leave) throw new ApiError(404, 'Leave request not found');

  if (String(leave.employee._id) === String(req.user.employee)) {
    throw new ApiError(403, 'You cannot approve or reject your own leave');
  }
  if (!(await canAccessEmployee(req.user, leave.employee._id))) {
    throw new ApiError(403, 'This employee is not in your team');
  }
  if (leave.status !== 'Pending') throw new ApiError(400, `This request is already ${leave.status.toLowerCase()}`);

  const { status, comment = '' } = req.body;

  if (status === 'Approved') {
    // Deduct from the balance atomically, and only if enough days remain
    const key = `leaveBalance.${balanceKey(leave.leaveType)}`;
    const updated = await Employee.updateOne(
      { _id: leave.employee._id, [key]: { $gte: leave.days } },
      { $inc: { [key]: -leave.days } }
    );
    if (updated.modifiedCount === 0) throw new ApiError(400, 'Employee no longer has enough leave balance');
  }

  leave.status = status;
  leave.reviewComment = comment;
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  await leave.save();

  await notify(
    leave.employee.user,
    `Your ${leave.leaveType} leave from ${formatDate(leave.startDate)} was ${status.toLowerCase()} by ${req.user.name}${comment ? `: "${comment}"` : ''}`,
    '/leaves'
  );

  res.json(leave);
};

// PUT /api/leaves/:id/cancel — an employee withdraws their own request.
// Pending requests can always be cancelled; approved ones only before they start
// (the days are given back to the balance).
const cancelLeave = async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  if (!leave) throw new ApiError(404, 'Leave request not found');
  if (String(leave.employee) !== String(req.user.employee)) throw new ApiError(403, 'You can only cancel your own leave');

  if (leave.status === 'Approved') {
    if (leave.startDate <= new Date()) throw new ApiError(400, 'Leave that has already started cannot be cancelled');
    await Employee.updateOne({ _id: leave.employee }, { $inc: { [`leaveBalance.${balanceKey(leave.leaveType)}`]: leave.days } });
  } else if (leave.status !== 'Pending') {
    throw new ApiError(400, `A ${leave.status.toLowerCase()} request cannot be cancelled`);
  }

  leave.status = 'Cancelled';
  await leave.save();
  res.json(leave);
};

module.exports = { applyLeave, getMyLeaves, getLeaves, updateLeaveStatus, cancelLeave };
