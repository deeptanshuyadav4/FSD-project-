// Small shared helpers used across controllers.

// Custom error that carries an HTTP status code. Throw it anywhere in a
// controller and the error middleware turns it into a JSON response.
class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const TIMEZONE = process.env.TZ_NAME || 'Asia/Kolkata';

// Returns a date as "YYYY-MM-DD" in the company's time zone. Attendance uses
// this string as the "day" key so one employee has one record per day.
const toDateKey = (date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);

// Counts working days (Mon–Fri) between two dates, both inclusive.
const countWorkingDays = (start, end) => {
  let count = 0;
  const d = new Date(start);
  d.setHours(0, 0, 0, 0);
  const last = new Date(end);
  last.setHours(0, 0, 0, 0);
  while (d <= last) {
    const day = d.getDay();
    if (day !== 0 && day !== 6) count += 1;
    d.setDate(d.getDate() + 1);
  }
  return count;
};

// Counts all calendar days between two dates, both inclusive.
const countDays = (start, end) =>
  Math.floor((new Date(end).setHours(0, 0, 0, 0) - new Date(start).setHours(0, 0, 0, 0)) / 86400000) + 1;

const round2 = (n) => Math.round(n * 100) / 100;

// Escapes user input before using it inside a RegExp (used by search).
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

module.exports = { ApiError, toDateKey, countWorkingDays, countDays, round2, escapeRegex };
