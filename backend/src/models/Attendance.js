const mongoose = require('mongoose');

// One document per employee per day.
const attendanceSchema = new mongoose.Schema(
  {
    employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
    // "YYYY-MM-DD" string, so querying a day or a month is a simple match
    date: { type: String, required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date },
    hours: { type: Number, default: 0 },
    status: { type: String, enum: ['Present', 'Half Day', 'Absent'], default: 'Present' },
  },
  { timestamps: true }
);

// Prevents two check-ins for the same employee on the same day
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);
