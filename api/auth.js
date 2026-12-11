const {
  handlePreflight,
  sendJson,
  parseJsonBody,
  getNormalizedRoute,
  handleApiError,
} = require('./_lib/http');
const { getStore } = require('./_lib/supabase');
const { hashPassword, comparePassword, signToken, authenticateRequest } = require('./_lib/auth');
const { mapUser } = require('./_lib/mappers');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  try {
    const method = String(req.method || 'GET').toUpperCase();
    const route = getNormalizedRoute(req);
    const store = getStore();

    if (route === '/auth/register') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST, OPTIONS');
        return sendJson(res, 405, {
          success: false,
          message: `Method ${method} not allowed on /api/auth/register. Use POST.`,
        });
      }
      const body = await parseJsonBody(req);
      const fullName = String(body.fullName || '').trim();
      const email = String(body.email || '').toLowerCase().trim();
      const password = String(body.password || '');
      const phone = String(body.phone || '').trim();
      const department = String(body.department || '').trim();

      if (fullName.length < 2 || fullName.length > 100) {
        return sendJson(res, 400, { success: false, message: 'Full name must be 2-100 characters.' });
      }
      if (!EMAIL_REGEX.test(email)) {
        return sendJson(res, 400, { success: false, message: 'Please provide a valid email address.' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { success: false, message: 'Password must be at least 6 characters.' });
      }

      const existing = await store.findUserByEmail(email);
      if (existing) {
        return sendJson(res, 409, {
          success: false,
          message: 'An account with this email already exists.',
        });
      }

      const passwordHash = await hashPassword(password);
      const created = await store.createUser({
        fullName,
        email,
        passwordHash,
        role: 'user',
        phone,
        department,
      });

      const token = signToken(created);
      return sendJson(res, 201, {
        success: true,
        message: 'Account registered successfully.',
        data: {
          token,
          user: mapUser(created),
        },
      });
    }

    if (route === '/auth/login') {
      if (method !== 'POST') {
        res.setHeader('Allow', 'POST, OPTIONS');
        return sendJson(res, 405, {
          success: false,
          message: `Method ${method} not allowed on /api/auth/login. Use POST.`,
        });
      }
      const body = await parseJsonBody(req);
      const email = String(body.email || '').toLowerCase().trim();
      const password = String(body.password || '');

      if (!EMAIL_REGEX.test(email) || !password) {
        return sendJson(res, 400, { success: false, message: 'Valid email and password are required.' });
      }

      const user = await store.findUserByEmail(email);
      if (!user) {
        return sendJson(res, 401, { success: false, message: 'Invalid email or password.' });
      }
      if (!user.is_active) {
        return sendJson(res, 403, {
          success: false,
          message: 'Your account has been suspended. Please contact an administrator.',
        });
      }

      const valid = await comparePassword(password, user.password_hash);
      if (!valid) {
        return sendJson(res, 401, { success: false, message: 'Invalid email or password.' });
      }

      const token = signToken(user);
      return sendJson(res, 200, {
        success: true,
        message: 'Login successful.',
        data: {
          token,
          user: mapUser(user),
        },
      });
    }

    if (method === 'GET' && (route === '/auth/me' || route === '/users/profile')) {
      const user = await authenticateRequest(req, store);
      return sendJson(res, 200, {
        success: true,
        data: { user: mapUser(user) },
      });
    }

    if (method === 'PUT' && route === '/users/profile') {
      const user = await authenticateRequest(req, store);
      const body = await parseJsonBody(req);
      const updates = {};

      if (body.fullName !== undefined) {
        const trimmed = String(body.fullName).trim();
        if (trimmed.length < 2 || trimmed.length > 100) {
          return sendJson(res, 400, { success: false, message: 'Full name must be 2-100 characters.' });
        }
        updates.fullName = trimmed;
      }
      if (body.phone !== undefined) updates.phone = String(body.phone).trim().slice(0, 30);
      if (body.department !== undefined) updates.department = String(body.department).trim().slice(0, 100);

      const updated = await store.updateUser(user.id, updates);
      return sendJson(res, 200, {
        success: true,
        message: 'Profile updated successfully.',
        data: { user: mapUser(updated) },
      });
    }

    return sendJson(res, 404, {
      success: false,
      message: `Route not found: ${req.method} ${route}`,
    });
  } catch (err) {
    return handleApiError(res, err);
  }
};
