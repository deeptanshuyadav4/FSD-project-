const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const Leave = require('../models/Leave');
const { scopeFilter } = require('../utils/access');
const { ApiError, toDateKey, round2, countWorkingDays } = require('../utils/helpers');

const HALF_DAY_BELOW_HOURS = 4; // fewer hours than this counts as a half day

const hoursBetween = (start, end) => round2((new Date(end) - new Date(start)) / 3600000);

// Works out the status from the hours worked
const statusFor = (hours) => (hours < HALF_DAY_BELOW_HOURS ? 'Half Day' : 'Present');

// "2026-12" style prefix and first/last dates for a month query
const monthRange = (month, year) => {
  const m = String(month).padStart(2, '0');
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0); // day 0 of next month = last day of this month
  return { prefix: `${year}-${m}`, start, end };
};

const requireEmployee = async (user) => {
  if (!user.employee) throw new ApiError(400, 'No employee profile is linked to your account');
  const employee = await Employee.findById(user.employee);
  if (!employee || employee.status !== 'Active') throw new ApiError(403, 'Only active employees can mark attendance');
  return employee;
};

// POST /api/attendance/checkin
const checkIn = async (req, res) => {
  const employee = await requireEmployee(req.user);
  const date = toDateKey();

  const existing = await Attendance.findOne({ employee: employee._id, date });
  if (existing) throw new ApiError(400, 'You have already checked in today');

  const record = await Attendance.create({ employee: employee._id, date, checkIn: new Date() });
  res.status(201).json(record);
};

// POST /api/attendance/checkout
const checkOut = async (req, res) => {
  const employee = await requireEmployee(req.user);
  const record = await Attendance.findOne({ employee: employee._id, date: toDateKey() });

  if (!record) throw new ApiError(400, 'You have not checked in today');
  if (record.checkOut) throw new ApiError(400, 'You have already checked out today');

  record.checkOut = new Date();
  record.hours = hoursBetween(record.checkIn, record.checkOut);
  record.status = statusFor(record.hours);
  await record.save();
  res.json(record);
};

// GET /api/attendance/today — the logged-in user's record for today (or null)
const getToday = async (req, res) => {
  if (!req.user.employee) return res.json(null);
  const record = await Attendance.findOne({ employee: req.user.employee, date: toDateKey() });
  return res.json(record);
};

// GET /api/attendance/me?month=12&year=2026 — own history
const getMyAttendance = async (req, res) => {
  const filter = { employee: req.user.employee || null };
  if (req.query.month && req.query.year) {
    filter.date = { $regex: `^${monthRange(+req.query.month, +req.query.year).prefix}` };
  }
  const records = await Attendance.find(filter).sort('-date').limit(400);
  res.json(records);
};

// GET /api/attendance?date=2026-12-20 | ?month=&year= | &employee=<id>
// Admin sees everyone, managers see their team.
const getAttendance = async (req, res) => {
  const filter = await scopeFilter(req.user);
  const { date, month, year, employee } = req.query;

  if (employee) {
    const allowed = !filter.employee || filter.employee.$in?.some((id) => String(id) === employee);
    if (!allowed) throw new ApiError(403, 'You cannot view this employee\'s attendance');
    filter.employee = employee;
  }
  if (date) filter.date = date;
  else if (month && year) filter.date = { $regex: `^${monthRange(+month, +year).prefix}` };

  const records = await Attendance.find(filter)
    .populate('employee', 'employeeId name designation')
    .sort('-date -checkIn')
    .limit(1000);
  res.json(records);
};

// GET /api/attendance/report?month=12&year=2026 — monthly summary per employee
const getMonthlyReport = async (req, res) => {
  const now = new Date();
  const month = +req.query.month || now.getMonth() + 1;
  const year = +req.query.year || now.getFullYear();
  const { prefix, start, end } = monthRange(month, year);

  // Only count working days that have already happened
  const lastDay = end < now ? end : now;
  const workingDays = start > now ? 0 : countWorkingDays(start, lastDay);

  const scope = await scopeFilter(req.user);
  const employeeFilter = { status: 'Active' };
  if (scope.employee) employeeFilter._id = scope.employee.$in ? { $in: scope.employee.$in } : scope.employee;

  const employees = await Employee.find(employeeFilter).populate('department', 'name').sort('employeeId');
  const ids = employees.map((e) => e._id);

  // Group attendance by employee in the database
  const stats = await Attendance.aggregate([
    { $match: { employee: { $in: ids }, date: { $regex: `^${prefix}` } } },
    {
      $group: {
        _id: '$employee',
        present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
        halfDay: { $sum: { $cond: [{ $eq: ['$status', 'Half Day'] }, 1, 0] } },
        totalHours: { $sum: '$hours' },
      },
    },
  ]);
  const statMap = Object.fromEntries(stats.map((s) => [String(s._id), s]));

  // Approved leave days that fall on working days in this month
  const leaves = await Leave.find({
    employee: { $in: ids },
    status: 'Approved',
    startDate: { $lte: lastDay },
    endDate: { $gte: start },
  });
  const leaveMap = {};
  leaves.forEach((l) => {
    const from = l.startDate > start ? l.startDate : start;
    const to = l.endDate < lastDay ? l.endDate : lastDay;
    leaveMap[String(l.employee)] = (leaveMap[String(l.employee)] || 0) + countWorkingDays(from, to);
  });

  const report = employees.map((e) => {
    const s = statMap[String(e._id)] || { present: 0, halfDay: 0, totalHours: 0 };
    const onLeave = leaveMap[String(e._id)] || 0;
    const absent = Math.max(workingDays - s.present - s.halfDay - onLeave, 0);
    const daysWorked = s.present + s.halfDay;
    return {
      employee: { _id: e._id, employeeId: e.employeeId, name: e.name, department: e.department?.name || '' },
      present: s.present,
      halfDay: s.halfDay,
      onLeave,
      absent,
      totalHours: round2(s.totalHours),
      avgHours: daysWorked ? round2(s.totalHours / daysWorked) : 0,
    };
  });

  res.json({ month, year, workingDays, report });
};

// PUT /api/attendance/:id  (admin) — correct a check-in/check-out time
const updateAttendance = async (req, res) => {
  const record = await Attendance.findById(req.params.id);
  if (!record) throw new ApiError(404, 'Attendance record not found');

  if (req.body.checkIn) record.checkIn = new Date(req.body.checkIn);
  if (req.body.checkOut) record.checkOut = new Date(req.body.checkOut);
  if (record.checkOut && record.checkOut <= record.checkIn) {
    throw new ApiError(400, 'Check-out must be after check-in');
  }
  if (record.checkOut) {
    record.hours = hoursBetween(record.checkIn, record.checkOut);
    record.status = statusFor(record.hours);
  }
  await record.save();
  res.json(record);
};

module.exports = { checkIn, checkOut, getToday, getMyAttendance, getAttendance, getMonthlyReport, updateAttendance };
