const { body, param, query } = require('express-validator');
const { STATUSES } = require('../models/Application');

const id = [param('id').isMongoId().withMessage('Invalid application id')];

// A required-on-create, optional-on-update text field.
const requiredText = (field, label, isUpdate) => {
  const chain = body(field);
  if (isUpdate) chain.optional();
  return chain
    .isString().withMessage(`${label} is required`).bail()
    .trim().notEmpty().withMessage(`${label} is required`)
    .isLength({ max: 100 }).withMessage(`${label} must be at most 100 characters`);
};

const fields = (isUpdate) => [
  requiredText('company', 'Company', isUpdate),
  requiredText('role', 'Role', isUpdate),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('location').optional().isString().trim().isLength({ max: 100 }),
  body('jobUrl').optional({ values: 'falsy' }).trim()
    .isURL({ require_protocol: true }).withMessage('Job URL must be a valid URL starting with http(s)://'),
  body('salary').optional({ values: 'null' }).isFloat({ min: 0 }).withMessage('Salary must be a positive number').toFloat(),
  body('appliedOn').optional({ values: 'null' }).isISO8601().withMessage('Applied date must be a valid date').toDate(),
  body('followUpOn').optional({ values: 'null' }).isISO8601().withMessage('Follow-up date must be a valid date').toDate(),
  body('notes').optional().isString().isLength({ max: 2000 }).withMessage('Notes must be at most 2000 characters'),
];

const list = [
  query('status').optional().isIn(STATUSES).withMessage('Invalid status filter'),
  query('search').optional().isString().trim().isLength({ max: 100 }),
  query('sort').optional().isIn(['newest', 'oldest', 'company', 'followUp']).withMessage('Invalid sort option'),
  query('page').optional().isInt({ min: 1 }).toInt(),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
];

module.exports = {
  id,
  create: fields(false),
  update: [...id, ...fields(true)],
  list,
};
