const { validationResult } = require('express-validator');

// Put this after a list of express-validator rules. If any rule failed it
// responds with 400 and the list of field errors; otherwise it continues.
const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  return res.status(400).json({ message: errors[0].message, errors });
};

module.exports = validate;
