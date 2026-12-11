const {
  handlePreflight,
  sendJson,
  parseJsonBody,
  getNormalizedRoute,
  isValidUuid,
  handleApiError,
} = require('./_lib/http');
const { getStore } = require('./_lib/supabase');
const { authenticateRequest, requireAdminUser } = require('./_lib/auth');
const { mapUser, mapLostItem, mapFoundItem, mapClaim } = require('./_lib/mappers');

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  try {
    const route = getNormalizedRoute(req);
    const store = getStore();
    const user = await authenticateRequest(req, store);
    requireAdminUser(user);

    if (req.method === 'GET' && route === '/admin/dashboard') {
      const stats = await store.getAdminDashboard();
      return sendJson(res, 200, {
        success: true,
        data: stats,
      });
    }

    if (req.method === 'GET' && route === '/admin/users') {
      const rows = await store.listUsers();
      return sendJson(res, 200, {
        success: true,
        data: { users: rows.map(mapUser) },
      });
    }

    const userUpdateMatch = route.match(/^\/admin\/users\/([^/]+)$/);
    if (req.method === 'PUT' && userUpdateMatch) {
      const targetId = userUpdateMatch[1];
      if (!isValidUuid(targetId)) {
        return sendJson(res, 400, { success: false, message: 'Invalid user identifier.' });
      }
      if (targetId === user.id) {
        return sendJson(res, 400, {
          success: false,
          message: 'You cannot modify your own role or active status from this endpoint.',
        });
      }

      const body = await parseJsonBody(req);
      const updates = {};
      if (typeof body.isActive === 'boolean') updates.isActive = body.isActive;
      if (body.role === 'user' || body.role === 'admin') updates.role = body.role;

      const updated = await store.updateUser(targetId, updates);
      if (!updated) {
        return sendJson(res, 404, { success: false, message: 'User not found.' });
      }

      return sendJson(res, 200, {
        success: true,
        message: 'User account updated.',
        data: { user: mapUser(updated) },
      });
    }

    if (req.method === 'GET' && route === '/admin/items') {
      const [lostRes, foundRes] = await Promise.all([
        store.listItems('lost'),
        store.listItems('found'),
      ]);

      const items = [
        ...lostRes.rows.map((r) => ({
          ...mapLostItem(r, lostRes.usersMap.get(r.reported_by) || null),
          itemType: 'lost',
        })),
        ...foundRes.rows.map((r) => ({
          ...mapFoundItem(r, foundRes.usersMap.get(r.reported_by) || null),
          itemType: 'found',
        })),
      ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      return sendJson(res, 200, {
        success: true,
        data: { items },
      });
    }

    if (req.method === 'GET' && route === '/admin/claims') {
      const list = await store.listClaims();
      const claims = list.map((entry) => mapClaim(entry.claim, entry));
      return sendJson(res, 200, {
        success: true,
        data: { claims },
      });
    }

    return sendJson(res, 404, { success: false, message: `Route not found: ${req.method} ${route}` });
  } catch (err) {
    return handleApiError(res, err);
  }
};
