const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (user) => jwt.sign({ sub: user.id }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create({ name, email, password });
  res.status(201).json({ success: true, token: signToken(user), user });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  // Same message for unknown email and wrong password, so accounts can't be probed.
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  res.json({ success: true, token: signToken(user), user });
});

/**
 * Creates a throwaway guest account and logs it in, so the app can be used without signing up.
 * The email uses the reserved `.invalid` domain and the password is random and never returned,
 * so nobody can log in to a guest account with a password: the token is the only way in.
 * A guest is a normal user in every other way, so all data isolation rules still apply.
 */
exports.guest = asyncHandler(async (_req, res) => {
  const user = await User.create({
    name: 'Guest',
    email: `guest-${crypto.randomUUID()}@guest.apptrack.invalid`,
    password: crypto.randomBytes(24).toString('hex'),
    isGuest: true,
  });
  res.status(201).json({ success: true, token: signToken(user), user });
});

exports.me = (req, res) => {
  res.json({ success: true, user: req.user });
};
