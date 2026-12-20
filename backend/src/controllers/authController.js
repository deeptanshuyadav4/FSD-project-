const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Employee = require('../models/Employee');
const nextEmployeeId = require('../utils/employeeId');
const { ApiError } = require('../utils/helpers');

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// Shape of the user object sent to the frontend (never includes the password)
const publicUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  isActive: user.isActive,
  employee: user.employee,
});

// POST /api/auth/register  (public)
// Self-registration always creates an "employee" account. The very first
// account in an empty database becomes the admin, so a fresh install works.
// If HR already created an Employee record with this email, the new account
// is linked to it; otherwise a basic Employee profile is created.
const register = async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) throw new ApiError(409, 'Email is already registered');

  const isFirstUser = (await User.countDocuments()) === 0;
  const role = isFirstUser ? 'admin' : 'employee';

  let employee = await Employee.findOne({ email });
  if (employee && employee.user) throw new ApiError(409, 'This employee already has an account');
  if (!employee) {
    employee = await Employee.create({
      employeeId: await nextEmployeeId(),
      name,
      email,
      designation: isFirstUser ? 'HR Administrator' : '',
    });
  }

  const user = await User.create({ name, email, password, role, employee: employee._id });
  employee.user = user._id;
  await employee.save();

  res.status(201).json({ token: signToken(user), user: publicUser(user) });
};

// POST /api/auth/login
const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (!user.isActive) throw new ApiError(403, 'Your account has been deactivated. Contact HR.');

  res.json({ token: signToken(user), user: publicUser(user) });
};

// GET /api/auth/me
const getMe = async (req, res) => {
  const employee = req.user.employee
    ? await Employee.findById(req.user.employee).populate('department', 'name')
    : null;
  res.json({ user: publicUser(req.user), employee });
};

// PUT /api/auth/change-password
const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(currentPassword))) {
    throw new ApiError(400, 'Current password is incorrect');
  }
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password updated successfully' });
};

// POST /api/auth/forgot-password  (bonus)
// Creates a one-time reset token valid for 15 minutes. Only its SHA-256 hash is
// stored. In a real deployment the link would be emailed; in development the
// link is returned in the response so the flow can be tested without email.
const forgotPassword = async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  const response = { message: 'If that email is registered, a reset link has been generated.' };
  if (!user) return res.json(response);

  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordToken = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;
  await user.save();

  if (process.env.NODE_ENV !== 'production') {
    const client = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0];
    response.resetUrl = `${client}/reset-password/${rawToken}`;
  }
  return res.json(response);
};

// POST /api/auth/reset-password/:token  (bonus)
const resetPassword = async (req, res) => {
  const hashed = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpires: { $gt: Date.now() },
  });
  if (!user) throw new ApiError(400, 'Reset link is invalid or has expired');

  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  res.json({ message: 'Password has been reset. You can now log in.' });
};

module.exports = { register, login, getMe, changePassword, forgotPassword, resetPassword, publicUser };
