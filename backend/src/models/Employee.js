const mongoose = require('mongoose');

// Employee holds profile and job details. Every employee can (optionally)
// have a login account in the User collection.
const employeeSchema = new mongoose.Schema(
  {
    employeeId: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: {
      type: String,
      trim: true,
      match: [/^[0-9]{10}$/, 'Phone must be a 10 digit number'],
    },
    gender: { type: String, enum: ['Male', 'Female', 'Other', ''], default: '' },
    dateOfBirth: Date,
    address: { type: String, trim: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
    designation: { type: String, trim: true, default: '' },
    joiningDate: { type: Date, default: Date.now },
    // Monthly basic salary in rupees. Payroll calculates allowances from it.
    salary: { type: Number, min: 0, default: 0 },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
    // Remaining leave days for the current year
    leaveBalance: {
      casual: { type: Number, default: 12, min: 0 },
      sick: { type: Number, default: 10, min: 0 },
      earned: { type: Number, default: 15, min: 0 },
    },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

// Text-friendly indexes used by search and filters
employeeSchema.index({ name: 1 });
employeeSchema.index({ department: 1, status: 1 });

module.exports = mongoose.model('Employee', employeeSchema);
