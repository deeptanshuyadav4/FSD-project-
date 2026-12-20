// Helpers for role-based data access: which employees a user is allowed to see.
const Department = require('../models/Department');
const Employee = require('../models/Employee');
const User = require('../models/User');
const Notification = require('../models/Notification');

// IDs of employees in the departments this manager manages (not including the manager).
const getTeamEmployeeIds = async (user) => {
  if (!user.employee) return [];
  const departments = await Department.find({ manager: user.employee }).select('_id');
  const team = await Employee.find({
    department: { $in: departments.map((d) => d._id) },
    _id: { $ne: user.employee },
  }).select('_id');
  return team.map((e) => e._id);
};

// Returns a Mongo filter on the "employee" field limited to what the user may see:
//   admin    -> no limit (everyone)
//   manager  -> their team (+ themselves when includeSelf is true)
//   employee -> only themselves
const scopeFilter = async (user, { includeSelf = true } = {}) => {
  if (user.role === 'admin') return {};
  if (user.role === 'manager') {
    const ids = await getTeamEmployeeIds(user);
    if (includeSelf && user.employee) ids.push(user.employee);
    return { employee: { $in: ids } };
  }
  return { employee: user.employee || null };
};

// Can this user act on (view/approve) records of the given employee?
const canAccessEmployee = async (user, employeeId) => {
  if (user.role === 'admin') return true;
  if (String(user.employee) === String(employeeId)) return true;
  if (user.role === 'manager') {
    const ids = await getTeamEmployeeIds(user);
    return ids.some((id) => String(id) === String(employeeId));
  }
  return false;
};

// Creates an in-app notification. Failures are logged, never thrown, so a
// notification problem can't break the main action.
const notify = async (recipientUserId, message, link = '') => {
  if (!recipientUserId) return;
  try {
    await Notification.create({ recipient: recipientUserId, message, link });
  } catch (err) {
    console.error('Notification failed:', err.message);
  }
};

// Notifies all admin users (used e.g. when a leave has no department manager).
const notifyAdmins = async (message, link = '') => {
  const admins = await User.find({ role: 'admin', isActive: true }).select('_id');
  await Promise.all(admins.map((a) => notify(a._id, message, link)));
};

module.exports = { getTeamEmployeeIds, scopeFilter, canAccessEmployee, notify, notifyAdmins };
