const Employee = require('../models/Employee');

// Generates the next employee code: EMP101, EMP102, ...
// Looks at the highest existing EMP number and adds one.
const nextEmployeeId = async () => {
  const last = await Employee.aggregate([
    { $match: { employeeId: /^EMP\d+$/ } },
    { $project: { num: { $toInt: { $substr: ['$employeeId', 3, -1] } } } },
    { $sort: { num: -1 } },
    { $limit: 1 },
  ]);
  const next = last.length ? last[0].num + 1 : 101;
  return `EMP${next}`;
};

module.exports = nextEmployeeId;
