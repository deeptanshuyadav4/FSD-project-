// Fills the database with demo data so every screen has something to show.
// Run with:  npm run seed      (WARNING: it deletes all existing HRMS data)
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

const User = require('./models/User');
const Employee = require('./models/Employee');
const Department = require('./models/Department');
const Attendance = require('./models/Attendance');
const Leave = require('./models/Leave');
const Payroll = require('./models/Payroll');
const Notification = require('./models/Notification');
const { calculateSalary } = require('./controllers/payrollController');
const { toDateKey, round2 } = require('./utils/helpers');

const PASSWORD = 'password123';

const people = [
  // [name, dept, designation, salary, role]
  ['Anita Verma', 'Human Resources', 'HR Manager', 60000, 'admin'],
  ['Rohit Mehra', 'Engineering', 'Engineering Manager', 90000, 'manager'],
  ['Priya Nair', 'Sales', 'Sales Manager', 70000, 'manager'],
  ['Rahul Sharma', 'Engineering', 'Software Developer', 45000, 'employee'],
  ['Sneha Gupta', 'Engineering', 'Frontend Developer', 42000, 'employee'],
  ['Arjun Singh', 'Engineering', 'QA Engineer', 38000, 'employee'],
  ['Kavya Iyer', 'Engineering', 'DevOps Engineer', 50000, 'employee'],
  ['Vikram Rao', 'Sales', 'Sales Executive', 32000, 'employee'],
  ['Neha Joshi', 'Sales', 'Business Analyst', 40000, 'employee'],
  ['Aman Khan', 'Finance', 'Accountant', 36000, 'employee'],
  ['Pooja Das', 'Finance', 'Finance Analyst', 44000, 'employee'],
  ['Karan Malhotra', 'Human Resources', 'HR Executive', 30000, 'employee'],
];

const departments = [
  ['Human Resources', 'Recruitment, people operations and payroll'],
  ['Engineering', 'Product development and infrastructure'],
  ['Sales', 'Business development and client relations'],
  ['Finance', 'Accounts, budgeting and compliance'],
];

// A Date on the given "YYYY-MM-DD" day at hh:mm local time
const at = (dateKey, h, m) => {
  const [y, mo, d] = dateKey.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m);
};

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected. Clearing old data...');
  await Promise.all([User, Employee, Department, Attendance, Leave, Payroll, Notification].map((M) => M.deleteMany({})));

  const deptDocs = {};
  for (const [name, description] of departments) {
    deptDocs[name] = await Department.create({ name, description });
  }

  const employees = [];
  for (let i = 0; i < people.length; i += 1) {
    const [name, dept, designation, salary, role] = people[i];
    const email = `${name.split(' ')[0].toLowerCase()}@hrms.com`;
    const employee = await Employee.create({
      employeeId: `EMP${101 + i}`,
      name,
      email,
      phone: `98${String(76543210 + i * 1111).slice(0, 8)}`,
      gender: i % 2 ? 'Female' : 'Male',
      department: deptDocs[dept]._id,
      designation,
      salary,
      joiningDate: new Date(2023 + (i % 3), i % 12, 1 + i),
    });
    const user = await User.create({ name, email, password: PASSWORD, role, employee: employee._id });
    employee.user = user._id;
    await employee.save();
    employees.push({ employee, user, dept, role });
  }
  // Make one employee inactive to show the status filter
  employees[11].employee.status = 'Inactive';
  await employees[11].employee.save();
  employees[11].user.isActive = false;
  await employees[11].user.save();

  // Department managers
  const byName = (n) => employees.find((e) => e.employee.name === n).employee;
  await Department.updateOne({ _id: deptDocs['Human Resources']._id }, { manager: byName('Anita Verma')._id });
  await Department.updateOne({ _id: deptDocs.Engineering._id }, { manager: byName('Rohit Mehra')._id });
  await Department.updateOne({ _id: deptDocs.Sales._id }, { manager: byName('Priya Nair')._id });

  // Attendance for the last 30 days (weekdays only, not today) — about 90% turnout
  const records = [];
  for (let back = 30; back >= 1; back -= 1) {
    const day = new Date();
    day.setDate(day.getDate() - back);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    const key = toDateKey(day);
    employees.slice(0, 11).forEach(({ employee }, idx) => {
      if ((back * 7 + idx * 3) % 10 === 0) return; // occasional absence
      const inH = 9;
      const inM = (idx * 7 + back) % 45;
      const half = (back + idx) % 17 === 0;
      const outH = half ? 12 : 17 + ((idx + back) % 2);
      const outM = (idx * 11 + back * 3) % 60;
      const checkIn = at(key, inH, inM);
      const checkOut = at(key, outH, outM);
      const hours = round2((checkOut - checkIn) / 3600000);
      records.push({ employee: employee._id, date: key, checkIn, checkOut, hours, status: hours < 4 ? 'Half Day' : 'Present' });
    });
  }
  await Attendance.insertMany(records);

  // Leaves: some pending, approved and rejected
  const admin = employees[0].user;
  const future = (d) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(0, 0, 0, 0); return x; };
  await Leave.create([
    { employee: byName('Rahul Sharma')._id, leaveType: 'Casual', startDate: future(5), endDate: future(6), days: 2, reason: 'Family function in Lucknow' },
    { employee: byName('Vikram Rao')._id, leaveType: 'Sick', startDate: future(1), endDate: future(1), days: 1, reason: 'Doctor appointment' },
    { employee: byName('Aman Khan')._id, leaveType: 'Earned', startDate: future(10), endDate: future(14), days: 5, reason: 'Vacation' },
    { employee: byName('Sneha Gupta')._id, leaveType: 'Casual', startDate: future(-12), endDate: future(-12), days: 1, reason: 'Personal work', status: 'Approved', reviewedBy: employees[1].user._id, reviewedAt: new Date() },
    { employee: byName('Neha Joshi')._id, leaveType: 'Earned', startDate: future(-20), endDate: future(-18), days: 3, reason: 'Trip', status: 'Rejected', reviewComment: 'Quarter-end targets', reviewedBy: employees[2].user._id, reviewedAt: new Date() },
  ]);
  await Employee.updateOne({ _id: byName('Sneha Gupta')._id }, { $inc: { 'leaveBalance.casual': -1 } });

  // Payroll for the previous two months (first one paid)
  const now = new Date();
  for (let back = 2; back >= 1; back -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const docs = employees.slice(0, 11).map(({ employee }) => ({
      employee: employee._id,
      month: d.getMonth() + 1,
      year: d.getFullYear(),
      ...calculateSalary(employee.salary),
      status: back === 2 ? 'Paid' : 'Generated',
      paidOn: back === 2 ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : undefined,
    }));
    await Payroll.insertMany(docs);
  }

  await Notification.create([
    { recipient: admin._id, message: 'Aman Khan applied for 5 day(s) of Earned leave', link: '/leaves/approvals' },
    { recipient: employees[1].user._id, message: 'Rahul Sharma applied for 2 day(s) of Casual leave', link: '/leaves/approvals' },
    { recipient: employees[2].user._id, message: 'Vikram Rao applied for 1 day(s) of Sick leave', link: '/leaves/approvals' },
  ]);

  console.log('\nSeed complete. Log in with any of these (password: password123):');
  console.log('  Admin/HR : anita@hrms.com');
  console.log('  Manager  : rohit@hrms.com  (Engineering), priya@hrms.com (Sales)');
  console.log('  Employee : rahul@hrms.com, sneha@hrms.com, ...');
  await mongoose.disconnect();
};

seed().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
