const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev_local_test_jwt_secret_change_in_vercel';
}

async function hashPassword(plainPassword) {
  return bcrypt.hash(plainPassword, 10);
}

async function comparePassword(plainPassword, passwordHash) {
  return bcrypt.compare(plainPassword, passwordHash);
}

function signToken(user) {
  return jwt.sign(
    { userId: user.id || user._id, role: user.role },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function extractBearerToken(req) {
  const header = req.headers?.authorization || req.headers?.Authorization || '';
  if (!String(header).startsWith('Bearer ')) return null;
  return String(header).slice(7).trim();
}

async function authenticateRequest(req, store) {
  const token = extractBearerToken(req);
  if (!token) {
    throw Object.assign(new Error('Authentication required. Missing Bearer token.'), { statusCode: 401 });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    throw Object.assign(new Error('Invalid or expired authentication token.'), { statusCode: 401 });
  }

  const user = await store.findUserById(decoded.userId);
  if (!user) {
    throw Object.assign(new Error('Account associated with this token no longer exists.'), { statusCode: 401 });
  }
  if (!user.is_active) {
    throw Object.assign(new Error('Your account has been suspended.'), { statusCode: 403 });
  }
  return user;
}

async function optionalAuthenticateRequest(req, store) {
  const token = extractBearerToken(req);
  if (!token) return null;
  try {
    return await authenticateRequest(req, store);
  } catch {
    return null;
  }
}

function requireAdminUser(user) {
  if (!user || user.role !== 'admin') {
    throw Object.assign(new Error('Admin privileges required to access this resource.'), { statusCode: 403 });
  }
}

module.exports = {
  hashPassword,
  comparePassword,
  signToken,
  authenticateRequest,
  optionalAuthenticateRequest,
  requireAdminUser,
};
