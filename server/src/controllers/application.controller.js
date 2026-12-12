const { matchedData } = require('express-validator');
const Application = require('../models/Application');
const { STATUSES } = require('../models/Application');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const EDITABLE = ['company', 'role', 'status', 'location', 'jobUrl', 'salary', 'appliedOn', 'followUpOn', 'notes'];

const SORTS = {
  newest: { updatedAt: -1 },
  oldest: { updatedAt: 1 },
  company: { company: 1 },
  followUp: { followUpOn: 1 },
};

// Only copy known fields from the body, so clients can't set `user` or `_id`.
const pickEditable = (body) =>
  Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Every query is scoped by user, so one user can never read or change another's data.
async function findOwned(id, userId) {
  const app = await Application.findOne({ _id: id, user: userId });
  if (!app) throw ApiError.notFound('Application not found');
  return app;
}

exports.list = asyncHandler(async (req, res) => {
  // In Express 5 req.query is re-parsed on every access, so sanitizers like toInt()
  // don't stick to it. matchedData() returns the validated, converted values.
  const { status, search, sort = 'newest', page = 1, limit = 20 } = matchedData(req, { locations: ['query'] });

  const filter = { user: req.user._id };
  if (status) filter.status = status;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter).sort(SORTS[sort]).skip((page - 1) * limit).limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
  });
});

exports.get = asyncHandler(async (req, res) => {
  const app = await findOwned(req.params.id, req.user._id);
  res.json({ success: true, data: app });
});

exports.create = asyncHandler(async (req, res) => {
  const data = pickEditable(req.body);
  // Moving straight to "applied" without a date means it was applied today.
  if (data.status && data.status !== 'wishlist' && !data.appliedOn) data.appliedOn = new Date();

  const app = await Application.create({ ...data, user: req.user._id });
  res.status(201).json({ success: true, data: app });
});

exports.update = asyncHandler(async (req, res) => {
  const app = await findOwned(req.params.id, req.user._id);
  const updates = pickEditable(req.body);

  if (updates.status && updates.status !== 'wishlist' && !app.appliedOn && !updates.appliedOn) {
    updates.appliedOn = new Date();
  }

  app.set(updates);
  await app.save();
  res.json({ success: true, data: app });
});

exports.remove = asyncHandler(async (req, res) => {
  const app = await findOwned(req.params.id, req.user._id);
  await app.deleteOne();
  res.json({ success: true, message: 'Application deleted' });
});

exports.stats = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [grouped, upcoming] = await Promise.all([
    Application.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.find({
      user: userId,
      followUpOn: { $lte: inSevenDays },
      status: { $nin: ['offer', 'rejected'] },
    })
      .sort({ followUpOn: 1 })
      .limit(5)
      .select('company role status followUpOn'),
  ]);

  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  grouped.forEach((g) => { byStatus[g._id] = g.count; });

  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  const submitted = total - byStatus.wishlist;
  const responded = byStatus.interview + byStatus.offer + byStatus.rejected;

  res.json({
    success: true,
    data: {
      total,
      byStatus,
      // Share of submitted applications that got any reply (interview, offer or rejection).
      responseRate: submitted ? Math.round((responded / submitted) * 100) : 0,
      upcomingFollowUps: upcoming,
    },
  });
});
