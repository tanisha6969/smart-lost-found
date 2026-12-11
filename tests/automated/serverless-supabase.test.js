const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');

const { setTestStore } = require('../../api/_lib/supabase');
const { hashPassword } = require('../../api/_lib/auth');

const healthHandler = require('../../api/health');
const authHandler = require('../../api/auth');
const itemsHandler = require('../../api/items');
const matchesHandler = require('../../api/matches');
const claimsHandler = require('../../api/claims');
const adminHandler = require('../../api/admin');

function createInjectableTestStore() {
  const users = [];
  const lostItems = [];
  const foundItems = [];
  const matchResults = [];
  const claims = [];
  const notifications = [];
  const uploadedBlobs = new Map();

  function usersMapFor(ids) {
    const map = new Map();
    for (const id of ids) {
      const u = users.find((x) => x.id === id);
      if (u) map.set(id, u);
    }
    return map;
  }

  function filterRows(rows, type, filters = {}) {
    const dateCol = type === 'lost' ? 'lost_date' : 'found_date';
    const locCol = type === 'lost' ? 'lost_location' : 'found_location';
    return rows
      .filter((r) => {
        if (filters.reportedBy && r.reported_by !== filters.reportedBy) return false;
        if (filters.category && r.category !== filters.category) return false;
        if (filters.status && r.status !== filters.status) return false;
        if (filters.statuses && !filters.statuses.includes(r.status)) return false;
        if (filters.location && !r[locCol].toLowerCase().includes(filters.location.toLowerCase().trim())) {
          return false;
        }
        if (filters.dateFrom && r[dateCol] < filters.dateFrom) return false;
        if (filters.dateTo && r[dateCol] > filters.dateTo) return false;
        if (filters.search) {
          const q = filters.search.toLowerCase().trim();
          const hay = `${r.item_name} ${r.description} ${r.category}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  return {
    isConfigured: true,
    async uploadItemImage({ imageData, imageMimeType = 'image/jpeg', folder = 'items' }) {
      let mimeType = imageMimeType;
      if (String(imageData).startsWith('data:')) {
        const match = String(imageData).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
        if (!match) {
          throw Object.assign(new Error('Invalid image format. Only JPG, PNG, and WEBP images are allowed.'), {
            statusCode: 400,
          });
        }
        mimeType = match[1].toLowerCase();
      }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        throw Object.assign(new Error('Invalid image format. Only JPG, PNG, and WEBP images are allowed.'), {
          statusCode: 400,
        });
      }
      const key = `${folder}/${crypto.randomUUID()}.png`;
      uploadedBlobs.set(key, imageData);
      return `https://mock-supabase.local/storage/v1/object/public/item-images/${key}`;
    },
    async findUserByEmail(email) {
      return users.find((u) => u.email === String(email).toLowerCase().trim()) || null;
    },
    async findUserById(id) {
      return users.find((u) => u.id === id) || null;
    },
    async createUser({ fullName, email, passwordHash, role = 'user', phone = '', department = '' }) {
      const now = new Date().toISOString();
      const row = {
        id: crypto.randomUUID(),
        full_name: fullName,
        email: String(email).toLowerCase().trim(),
        password_hash: passwordHash,
        role,
        phone,
        department,
        is_active: true,
        created_at: now,
        updated_at: now,
      };
      users.push(row);
      return row;
    },
    async updateUser(id, updates) {
      const u = users.find((x) => x.id === id);
      if (!u) return null;
      if (updates.fullName !== undefined) u.full_name = updates.fullName;
      if (updates.phone !== undefined) u.phone = updates.phone;
      if (updates.department !== undefined) u.department = updates.department;
      if (updates.isActive !== undefined) u.is_active = updates.isActive;
      if (updates.role !== undefined) u.role = updates.role;
      u.updated_at = new Date().toISOString();
      return u;
    },
    async listUsers() {
      return [...users].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    },
    async listItems(type, filters = {}) {
      const source = type === 'lost' ? lostItems : foundItems;
      const rows = filterRows(source, type, filters);
      return { rows, usersMap: usersMapFor(rows.map((r) => r.reported_by)) };
    },
    async findItemById(type, id) {
      const source = type === 'lost' ? lostItems : foundItems;
      const row = source.find((x) => x.id === id) || null;
      const reporter = row ? users.find((u) => u.id === row.reported_by) || null : null;
      return { row, reporter };
    },
    async createItem(type, payload) {
      const now = new Date().toISOString();
      const isLost = type === 'lost';
      const row = {
        id: crypto.randomUUID(),
        item_name: payload.itemName,
        category: payload.category,
        description: payload.description,
        [isLost ? 'lost_date' : 'found_date']: payload.date,
        [isLost ? 'lost_location' : 'found_location']: payload.location,
        image_url: payload.imageUrl || '',
        status: payload.status || 'open',
        reported_by: payload.reportedBy,
        created_at: now,
        updated_at: now,
      };
      (isLost ? lostItems : foundItems).push(row);
      const reporter = users.find((u) => u.id === row.reported_by) || null;
      return { row, reporter };
    },
    async updateItem(type, id, updates) {
      const source = type === 'lost' ? lostItems : foundItems;
      const row = source.find((x) => x.id === id);
      if (!row) return { row: null, reporter: null };
      const isLost = type === 'lost';
      if (updates.itemName !== undefined) row.item_name = updates.itemName;
      if (updates.category !== undefined) row.category = updates.category;
      if (updates.description !== undefined) row.description = updates.description;
      if (updates.date !== undefined) row[isLost ? 'lost_date' : 'found_date'] = updates.date;
      if (updates.location !== undefined) row[isLost ? 'lost_location' : 'found_location'] = updates.location;
      if (updates.imageUrl !== undefined) row.image_url = updates.imageUrl;
      if (updates.status !== undefined) row.status = updates.status;
      row.updated_at = new Date().toISOString();
      const reporter = users.find((u) => u.id === row.reported_by) || null;
      return { row, reporter };
    },
    async deleteItem(type, id) {
      const source = type === 'lost' ? lostItems : foundItems;
      const idx = source.findIndex((x) => x.id === id);
      if (idx >= 0) source.splice(idx, 1);
      return true;
    },
    async upsertMatchResult(record) {
      const now = new Date().toISOString();
      const existing = matchResults.find(
        (m) => m.lost_item_id === record.lostItemId && m.found_item_id === record.foundItemId
      );
      if (existing) {
        Object.assign(existing, {
          name_score: record.nameScore,
          category_score: record.categoryScore,
          description_score: record.descriptionScore,
          location_score: record.locationScore,
          combined_score: record.combinedScore,
          updated_at: now,
        });
        return existing;
      }
      const row = {
        id: crypto.randomUUID(),
        lost_item_id: record.lostItemId,
        found_item_id: record.foundItemId,
        name_score: record.nameScore,
        category_score: record.categoryScore,
        description_score: record.descriptionScore,
        location_score: record.locationScore,
        combined_score: record.combinedScore,
        match_status: 'Match Found',
        algorithm_version: record.algorithmVersion || 'Weighted-Metadata-Text-v1',
        triggered_by: record.triggeredBy || null,
        created_at: now,
        updated_at: now,
      };
      matchResults.push(row);
      return row;
    },
    async listMatches({ itemId = null, itemType = null, userId = null, isAdmin = false } = {}) {
      return matchResults
        .filter((m) => {
          if (!itemId) return true;
          return itemType === 'lost' ? m.lost_item_id === itemId : m.found_item_id === itemId;
        })
        .sort((a, b) => b.combined_score - a.combined_score)
        .map((match) => ({
          match,
          lost: lostItems.find((i) => i.id === match.lost_item_id) || null,
          found: foundItems.find((i) => i.id === match.found_item_id) || null,
        }))
        .filter(({ lost, found }) => {
          if (!lost || !found) return false;
          if (itemId || isAdmin || !userId) return true;
          return lost.reported_by === userId || found.reported_by === userId;
        });
    },
    async createClaim({ itemType, lostItemId, foundItemId, claimantId, proofOfOwnership, contactInfo }) {
      const now = new Date().toISOString();
      const row = {
        id: crypto.randomUUID(),
        item_type: itemType,
        lost_item_id: lostItemId,
        found_item_id: foundItemId,
        claimant_id: claimantId,
        proof_of_ownership: proofOfOwnership,
        contact_info: contactInfo || '',
        status: 'pending',
        admin_remarks: '',
        reviewed_by: null,
        reviewed_at: null,
        created_at: now,
        updated_at: now,
      };
      claims.push(row);
      return row;
    },
    async findActiveClaim({ claimantId, itemType, itemId }) {
      const col = itemType === 'found' ? 'found_item_id' : 'lost_item_id';
      return (
        claims.find(
          (c) =>
            c.claimant_id === claimantId &&
            c.item_type === itemType &&
            c[col] === itemId &&
            ['pending', 'approved'].includes(c.status)
        ) || null
      );
    },
    async findClaimById(id) {
      return claims.find((c) => c.id === id) || null;
    },
    async updateClaim(id, updates) {
      const row = claims.find((c) => c.id === id);
      if (!row) return null;
      row.status = updates.status;
      row.admin_remarks = updates.adminRemarks || '';
      row.reviewed_by = updates.reviewedBy;
      row.reviewed_at = updates.reviewedAt || new Date().toISOString();
      row.updated_at = new Date().toISOString();
      return row;
    },
    async listClaims({ claimantId = null } = {}) {
      return claims
        .filter((c) => (!claimantId ? true : c.claimant_id === claimantId))
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map((claim) => ({
          claim,
          lostRow: claim.lost_item_id ? lostItems.find((i) => i.id === claim.lost_item_id) || null : null,
          foundRow: claim.found_item_id ? foundItems.find((i) => i.id === claim.found_item_id) || null : null,
          claimantRow: users.find((u) => u.id === claim.claimant_id) || null,
        }));
    },
    async createNotification({ userId, title, message, type = 'system', relatedId = null }) {
      const row = {
        id: crypto.randomUUID(),
        user_id: userId,
        title,
        message,
        type,
        related_id: relatedId,
        is_read: false,
        created_at: new Date().toISOString(),
      };
      notifications.push(row);
      return row;
    },
    async listNotifications(userId) {
      return notifications
        .filter((n) => n.user_id === userId)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    },
    async markNotificationRead(id, userId) {
      const n = notifications.find((x) => x.id === id && x.user_id === userId);
      if (!n) return null;
      n.is_read = true;
      return n;
    },
    async getPublicStats() {
      return {
        totalLostItems: lostItems.length,
        totalFoundItems: foundItems.length,
        returnedItems:
          lostItems.filter((i) => i.status === 'returned').length +
          foundItems.filter((i) => i.status === 'returned').length,
      };
    },
    async getAdminDashboard() {
      const all = [...lostItems, ...foundItems];
      const catMap = new Map();
      for (const item of all) {
        catMap.set(item.category, (catMap.get(item.category) || 0) + 1);
      }
      return {
        totals: {
          users: users.length,
          lostItems: lostItems.length,
          foundItems: foundItems.length,
          pendingClaims: claims.filter((c) => c.status === 'pending').length,
          returnedItems: all.filter((i) => i.status === 'returned').length,
          flaggedItems: all.filter((i) => i.status === 'flagged').length,
          aiMatches: matchResults.length,
        },
        categoryBreakdown: Array.from(catMap.entries())
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count),
      };
    },
  };
}

function createServerRouter() {
  return http.createServer(async (req, res) => {
    const urlPath = new URL(req.url, 'http://localhost').pathname;
    if (urlPath === '/api/health' || urlPath.startsWith('/api/stats/')) return healthHandler(req, res);
    if (urlPath === '/api/auth' || urlPath.startsWith('/api/auth/') || urlPath.startsWith('/api/users/')) return authHandler(req, res);
    if (urlPath === '/api/items' || urlPath.startsWith('/api/items/')) return itemsHandler(req, res);
    if (urlPath === '/api/matches' || urlPath.startsWith('/api/matches/')) return matchesHandler(req, res);
    if (urlPath === '/api/claims' || urlPath.startsWith('/api/claims/') || urlPath === '/api/notifications' || urlPath.startsWith('/api/notifications/')) {
      return claimsHandler(req, res);
    }
    if (urlPath.startsWith('/api/admin/')) return adminHandler(req, res);
    res.statusCode = 404;
    res.end(JSON.stringify({ success: false, message: 'Not Found' }));
  });
}

async function apiRequest(baseUrl, method, path, { body = null, token = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, body: json };
}

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('Vercel Serverless + Injectable Supabase Store API Tests', () => {
  let server;
  let baseUrl = '';
  let store;
  let userToken = '';
  let secondUserToken = '';
  let adminToken = '';
  let lostItemId = '';
  let foundItemId = '';
  let claimId = '';

  before(async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    process.env.JWT_SECRET = 'test_vercel_supabase_secret_123';

    store = createInjectableTestStore();
    const adminHash = await hashPassword('Admin@123');
    await store.createUser({
      fullName: 'Campus Admin',
      email: 'admin@campus.edu',
      passwordHash: adminHash,
      role: 'admin',
      department: 'Administration',
    });

    server = createServerRouter();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    setTestStore(null);
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('TC-01: returns 503 when Supabase env vars are missing and no test store is injected', async () => {
    setTestStore(null);
    const res = await apiRequest(baseUrl, 'GET', '/api/stats/public');
    assert.equal(res.status, 503);
    assert.match(res.body.message, /Supabase is not configured/i);
    setTestStore(store);
  });

  it('TC-02: GET /api/health and /api/stats/public return service status and counts', async () => {
    const health = await apiRequest(baseUrl, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.success, true);

    const stats = await apiRequest(baseUrl, 'GET', '/api/stats/public');
    assert.equal(stats.status, 200);
    assert.equal(stats.body.data.totalLostItems, 0);
  });

  it('TC-03: registers users with bcrypt password hashing and blocks duplicate emails', async () => {
    const reg1 = await apiRequest(baseUrl, 'POST', '/api/auth/register', {
      body: { fullName: 'Aarav Sharma', email: 'aarav@campus.edu', password: 'Password123' },
    });
    assert.equal(reg1.status, 201);
    assert.ok(reg1.body.data.token);
    assert.equal(reg1.body.data.user.role, 'user');
    userToken = reg1.body.data.token;

    const reg2 = await apiRequest(baseUrl, 'POST', '/api/auth/register', {
      body: { fullName: 'Priya Nair', email: 'priya@campus.edu', password: 'Password123' },
    });
    assert.equal(reg2.status, 201);
    secondUserToken = reg2.body.data.token;

    const dup = await apiRequest(baseUrl, 'POST', '/api/auth/register', {
      body: { fullName: 'Duplicate', email: 'aarav@campus.edu', password: 'Password123' },
    });
    assert.equal(dup.status, 409);
  });

  it('TC-04: authenticates valid logins, rejects bad passwords, and updates profile', async () => {
    const badLogin = await apiRequest(baseUrl, 'POST', '/api/auth/login', {
      body: { email: 'aarav@campus.edu', password: 'WrongPassword!' },
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await apiRequest(baseUrl, 'POST', '/api/auth/login', {
      body: { email: 'admin@campus.edu', password: 'Admin@123' },
    });
    assert.equal(adminLogin.status, 200);
    assert.equal(adminLogin.body.data.user.role, 'admin');
    adminToken = adminLogin.body.data.token;

    // Verify Vercel rewritten URL pattern (/api/auth?__route=auth/login) works for POST login
    const rewrittenLogin = await apiRequest(baseUrl, 'POST', '/api/auth?__route=auth/login', {
      body: { email: 'admin@campus.edu', password: 'Admin@123' },
    });
    assert.equal(rewrittenLogin.status, 200);
    assert.ok(rewrittenLogin.body.data.token);

    // Verify GET on /api/auth/login returns clear 405 Method Not Allowed from auth handler
    const wrongMethodLogin = await apiRequest(baseUrl, 'GET', '/api/auth/login');
    assert.equal(wrongMethodLogin.status, 405);

    const meRes = await apiRequest(baseUrl, 'GET', '/api/auth/me', { token: userToken });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, 'aarav@campus.edu');

    const profRes = await apiRequest(baseUrl, 'PUT', '/api/users/profile', {
      token: userToken,
      body: { department: 'Computer Science', phone: '+91-9876543210' },
    });
    assert.equal(profRes.status, 200);
    assert.equal(profRes.body.data.user.department, 'Computer Science');
  });

  it('TC-05: submits lost item report with image upload and retrieves own reports', async () => {
    const createLost = await apiRequest(baseUrl, 'POST', '/api/items/lost', {
      token: userToken,
      body: {
        itemName: 'College Student ID Card',
        category: 'ID Card / Documents',
        description: 'Blue lanyard engineering ID card lost near library.',
        lostDate: '2026-12-10',
        lostLocation: 'Central Library 2nd Floor',
        imageData: SAMPLE_PNG_DATA_URL,
      },
    });
    assert.equal(createLost.status, 201);
    assert.match(createLost.body.data.item.imageUrl, /^https:\/\/mock-supabase\.local\//);
    lostItemId = createLost.body.data.item._id;

    const myLost = await apiRequest(baseUrl, 'GET', '/api/items/lost?mine=true', { token: userToken });
    assert.equal(myLost.status, 200);
    assert.equal(myLost.body.data.items.length, 1);
  });

  it('TC-06: submits found item report and supports search & multi-filter queries', async () => {
    const createFound = await apiRequest(baseUrl, 'POST', '/api/items/found', {
      token: secondUserToken,
      body: {
        itemName: 'Student ID Card with Blue Lanyard',
        category: 'ID Card / Documents',
        description: 'Laminated student ID card on blue lanyard found near reading room.',
        foundDate: '2026-12-11',
        foundLocation: 'Central Library Reading Room',
        imageData: SAMPLE_PNG_DATA_URL,
      },
    });
    assert.equal(createFound.status, 201);
    foundItemId = createFound.body.data.item._id;

    const searchRes = await apiRequest(
      baseUrl,
      'GET',
      '/api/items/found?search=ID%20Card&category=ID%20Card%20%2F%20Documents&location=Library'
    );
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.body.data.items.length, 1);

    const emptyRes = await apiRequest(baseUrl, 'GET', '/api/items/found?category=Keys');
    assert.equal(emptyRes.status, 200);
    assert.equal(emptyRes.body.data.items.length, 0);
  });

  it('TC-07: validates uploaded images (rejects invalid MIME formats and missing images)', async () => {
    const badMime = await apiRequest(baseUrl, 'POST', '/api/items/lost', {
      token: userToken,
      body: {
        itemName: 'Bad File Item',
        category: 'Electronics',
        description: 'Testing invalid image mime rejection.',
        lostDate: '2026-12-10',
        lostLocation: 'Lab 1',
        imageData: 'data:text/plain;base64,SGVsbG8=',
      },
    });
    assert.equal(badMime.status, 400);

    const missingImg = await apiRequest(baseUrl, 'POST', '/api/items/lost', {
      token: userToken,
      body: {
        itemName: 'Missing Image Item',
        category: 'Electronics',
        description: 'Testing missing image rejection.',
        lostDate: '2026-12-10',
        lostLocation: 'Lab 1',
      },
    });
    assert.equal(missingImg.status, 400);
  });

  it('TC-08: runs weighted matching engine and returns Match Found with deterministic percentage', async () => {
    const compareRes = await apiRequest(baseUrl, 'POST', '/api/matches/compare', {
      token: userToken,
      body: { itemId: lostItemId, itemType: 'lost', threshold: 0.4 },
    });
    assert.equal(compareRes.status, 200);
    assert.equal(compareRes.body.data.matches.length, 1);
    const top = compareRes.body.data.matches[0];
    assert.equal(top.matchStatus, 'Match Found');
    assert.ok(top.combinedScore >= 0.4 && top.combinedScore <= 1);
    assert.equal(top.algorithmVersion, 'Weighted-Metadata-Text-v1');

    const listMatches = await apiRequest(baseUrl, 'GET', '/api/matches', { token: userToken });
    assert.equal(listMatches.status, 200);
    assert.ok(listMatches.body.data.matches.length >= 1);
  });

  it('TC-09: submits ownership claim, blocks self/duplicate claims, and notifies reporter', async () => {
    const selfClaim = await apiRequest(baseUrl, 'POST', '/api/claims', {
      token: secondUserToken,
      body: {
        itemId: foundItemId,
        itemType: 'found',
        proofOfOwnership: 'Trying to claim my own found report.',
      },
    });
    assert.equal(selfClaim.status, 400);

    const claimRes = await apiRequest(baseUrl, 'POST', '/api/claims', {
      token: userToken,
      body: {
        itemId: foundItemId,
        itemType: 'found',
        proofOfOwnership: 'Engineering CS ID card belonging to Aarav Sharma with blue strap.',
        contactInfo: '+91-9876543210',
      },
    });
    assert.equal(claimRes.status, 201);
    assert.equal(claimRes.body.data.claim.status, 'pending');
    claimId = claimRes.body.data.claim._id;

    const dupClaim = await apiRequest(baseUrl, 'POST', '/api/claims', {
      token: userToken,
      body: {
        itemId: foundItemId,
        itemType: 'found',
        proofOfOwnership: 'Duplicate claim attempt for the same found item.',
      },
    });
    assert.equal(dupClaim.status, 409);

    const finderNotifs = await apiRequest(baseUrl, 'GET', '/api/notifications', {
      token: secondUserToken,
    });
    assert.equal(finderNotifs.status, 200);
    assert.ok(finderNotifs.body.data.notifications.length >= 1);
  });

  it('TC-10: allows admin to approve claim, mark item returned, and mark notification read', async () => {
    const approveRes = await apiRequest(baseUrl, 'PUT', `/api/claims/${claimId}/status`, {
      token: adminToken,
      body: { status: 'approved', adminRemarks: 'ID verified at student desk.' },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.body.data.claim.status, 'approved');

    const returnRes = await apiRequest(baseUrl, 'PUT', `/api/claims/${claimId}/status`, {
      token: adminToken,
      body: { status: 'returned', adminRemarks: 'Handed over in person.' },
    });
    assert.equal(returnRes.status, 200);
    assert.equal(returnRes.body.data.claim.status, 'returned');

    const foundCheck = await apiRequest(baseUrl, 'GET', `/api/items/found/${foundItemId}`);
    assert.equal(foundCheck.body.data.item.status, 'returned');

    const notifs = await apiRequest(baseUrl, 'GET', '/api/notifications', { token: userToken });
    assert.ok(notifs.body.data.notifications.length >= 1);
    const notifId = notifs.body.data.notifications[0]._id;

    const readRes = await apiRequest(baseUrl, 'PUT', `/api/notifications/${notifId}/read`, {
      token: userToken,
    });
    assert.equal(readRes.status, 200);
    assert.equal(readRes.body.data.notification.isRead, true);
  });

  it('TC-11: enforces authentication and admin-only authorization (401/403)', async () => {
    const unauth = await apiRequest(baseUrl, 'GET', '/api/auth/me');
    assert.equal(unauth.status, 401);

    const nonAdminDash = await apiRequest(baseUrl, 'GET', '/api/admin/dashboard', { token: userToken });
    assert.equal(nonAdminDash.status, 403);

    const nonAdminClaim = await apiRequest(baseUrl, 'PUT', `/api/claims/${claimId}/status`, {
      token: userToken,
      body: { status: 'approved' },
    });
    assert.equal(nonAdminClaim.status, 403);
  });

  it('TC-12: validates bad inputs/UUIDs, blocks non-owner edits, and serves admin dashboard', async () => {
    const badId = await apiRequest(baseUrl, 'GET', '/api/items/lost/not-a-uuid');
    assert.equal(badId.status, 400);

    const nonOwnerEdit = await apiRequest(baseUrl, 'PUT', `/api/items/lost/${lostItemId}`, {
      token: secondUserToken,
      body: { itemName: 'Unauthorized Tamper' },
    });
    assert.equal(nonOwnerEdit.status, 403);

    const dash = await apiRequest(baseUrl, 'GET', '/api/admin/dashboard', { token: adminToken });
    assert.equal(dash.status, 200);
    assert.equal(dash.body.data.totals.users, 3);
    assert.equal(dash.body.data.totals.returnedItems, 1);

    const adminItems = await apiRequest(baseUrl, 'GET', '/api/admin/items', { token: adminToken });
    assert.equal(adminItems.status, 200);
    assert.equal(adminItems.body.data.items.length, 2);
  });
});
