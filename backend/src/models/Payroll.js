const mongoose = require('mongoose');

// One salary slip per employee per month.
const payrollSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2000 },
    basic: { type: Number, required: true, min: 0 },
    allowances: {
      hra: { type: Number, default: 0, min: 0 },
      da: { type: Number, default: 0, min: 0 },
      other: { type: Number, default: 0, min: 0 },
    },
    deductions: {
      pf: { type: Number, default: 0, min: 0 },
      tax: { type: Number, default: 0, min: 0 },
      lop: { type: Number, default: 0, min: 0 }, // loss of pay for unpaid days
      other: { type: Number, default: 0, min: 0 },
    },
    lopDays: { type: Number, default: 0, min: 0 },
    grossEarnings: { type: Number, required: true },
    totalDeductions: { type: Number, required: true },
    netPay: { type: Number, required: true },
    status: { type: String, enum: ['Generated', 'Paid'], default: 'Generated' },
    paidOn: Date,
  },
  { timestamps: true }
);

payrollSchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });

module.exports = mongoose.model('Payroll', payrollSchema);
