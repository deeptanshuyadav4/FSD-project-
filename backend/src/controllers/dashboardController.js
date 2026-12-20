const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const { getTeamEmployeeIds } = require('../utils/access');
const { toDateKey, round2 } = require('../utils/helpers');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Last n days as "YYYY-MM-DD" keys, oldest first
const lastDays = (n) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return toDateKey(d);
  });

// Personal dashboard for an employee
const employeeStats = async (user) => {
  const now = new Date();
  const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [employee, today, monthRecords, pendingLeaves, latestPayslip, upcomingLeave] = await Promise.all([
    Employee.findById(user.employee).populate('department', 'name'),
    Attendance.findOne({ employee: user.employee, date: toDateKey() }),
    Attendance.find({ employee: user.employee, date: { $regex: `^${monthPrefix}` } }).sort('date'),
    Leave.countDocuments({ employee: user.employee, status: 'Pending' }),
    Payroll.findOne({ employee: user.employee }).sort({ year: -1, month: -1 }),
    Leave.findOne({ employee: user.employee, status: 'Approved', endDate: { $gte: now } }).sort('startDate'),
  ]);

  const totalHours = round2(monthRecords.reduce((sum, r) => sum + (r.hours || 0), 0));
  const days = lastDays(7);
  const hoursByDay = Object.fromEntries(monthRecords.map((r) => [r.date, r.hours]));

  return {
    scope: 'self',
    employee,
    today,
    month: { daysPresent: monthRecords.length, totalHours },
    leaveBalance: employee?.leaveBalance,
    pendingLeaves,
    upcomingLeave,
    latestPayslip,
    hoursTrend: { labels: days.map((d) => d.slice(5)), data: days.map((d) => hoursByDay[d] || 0) },
  };
};

// Organisation (admin) or team (manager) dashboard
const orgStats = async (user) => {
  const isAdmin = user.role === 'admin';
  const teamIds = isAdmin ? null : await getTeamEmployeeIds(user);
  const empFilter = isAdmin ? {} : { _id: { $in: teamIds } };
  const empRef = isAdmin ? {} : { employee: { $in: teamIds } };

  const todayKey = toDateKey();
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  const [totalEmployees, activeEmployees, deptCounts, departments, presentToday, onLeaveToday, pendingLeaves, recentLeaves] =
    await Promise.all([
      Employee.countDocuments(empFilter),
      Employee.countDocuments({ ...empFilter, status: 'Active' }),
      Employee.aggregate([{ $match: empFilter }, { $group: { _id: '$department', count: { $sum: 1 } } }]),
      Department.find().select('name'),
      Attendance.countDocuments({ ...empRef, date: todayKey }),
      Leave.countDocuments({ ...empRef, status: 'Approved', startDate: { $lte: now }, endDate: { $gte: startOfToday } }),
      Leave.countDocuments({ ...empRef, status: 'Pending' }),
      Leave.find({ ...empRef, status: 'Pending' })
        .populate('employee', 'name employeeId')
        .sort('-createdAt')
        .limit(5),
    ]);

  const deptName = Object.fromEntries(departments.map((d) => [String(d._id), d.name]));
  const departmentWise = deptCounts
    .map((d) => ({ name: d._id ? deptName[String(d._id)] || 'Unknown' : 'Unassigned', count: d.count }))
    .sort((a, b) => b.count - a.count);

  // Attendance trend: employees present on each of the last 7 days
  const days = lastDays(7);
  const trend = await Attendance.aggregate([
    { $match: { ...empRef, date: { $in: days } } },
    { $group: { _id: '$date', count: { $sum: 1 } } },
  ]);
  const trendMap = Object.fromEntries(trend.map((t) => [t._id, t.count]));

  const stats = {
    scope: isAdmin ? 'organisation' : 'team',
    totalEmployees,
    activeEmployees,
    departmentCount: isAdmin ? departments.length : departmentWise.length,
    departmentWise,
    today: {
      present: presentToday,
      onLeave: onLeaveToday,
      absent: Math.max(activeEmployees - presentToday - onLeaveToday, 0),
    },
    pendingLeaves,
    recentLeaves,
    attendanceTrend: { labels: days.map((d) => d.slice(5)), data: days.map((d) => trendMap[d] || 0) },
  };

  // Payroll is admin-only: this month's totals plus the last 6 months
  if (isAdmin) {
    const months = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      return { month: d.getMonth() + 1, year: d.getFullYear() };
    });
    const sums = await Payroll.aggregate([
      { $match: { $or: months } },
      {
        $group: {
          _id: { month: '$month', year: '$year' },
          totalNet: { $sum: '$netPay' },
          totalGross: { $sum: '$grossEarnings' },
          count: { $sum: 1 },
          paid: { $sum: { $cond: [{ $eq: ['$status', 'Paid'] }, 1, 0] } },
        },
      },
    ]);
    const key = (m, y) => `${y}-${m}`;
    const sumMap = Object.fromEntries(sums.map((s) => [key(s._id.month, s._id.year), s]));
    const current = sumMap[key(now.getMonth() + 1, now.getFullYear())];

    stats.payroll = {
      currentMonth: {
        label: `${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
        totalNet: round2(current?.totalNet || 0),
        totalGross: round2(current?.totalGross || 0),
        slips: current?.count || 0,
        paid: current?.paid || 0,
      },
      trend: {
        labels: months.map((m) => `${MONTHS[m.month - 1]} ${String(m.year).slice(2)}`),
        data: months.map((m) => round2(sumMap[key(m.month, m.year)]?.totalNet || 0)),
      },
    };
  }

  return stats;
};

// GET /api/dashboard/stats — role-aware dashboard data
const getStats = async (req, res) => {
  const data = req.user.role === 'employee' ? await employeeStats(req.user) : await orgStats(req.user);
  // Admins and managers also get their own personal snapshot (today's check-in etc.)
  if (req.user.role !== 'employee' && req.user.employee) {
    data.me = await employeeStats(req.user);
  }
  res.json(data);
};

module.exports = { getStats };
