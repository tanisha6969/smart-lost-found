const STORAGE_KEY = 'slf_vercel_demo_db_v1';

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'with', 'near', 'at', 'in', 'on', 'of',
  'to', 'for', 'is', 'was', 'it', 'this', 'that', 'my', 'lost', 'found',
  'item', 'by', 'from', 'beside', 'around', 'inside', 'outside', 'very',
]);

function svgDataUrl(bg, accent, label, subtitle) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
    <rect width="400" height="300" rx="24" fill="${bg}"/>
    <rect x="48" y="46" width="304" height="208" rx="20" fill="#ffffff" stroke="${accent}" stroke-width="3"/>
    <circle cx="200" cy="118" r="38" fill="${bg}"/>
    <text x="200" y="128" font-family="Arial, sans-serif" font-size="28" font-weight="bold" fill="${accent}" text-anchor="middle">${label}</text>
    <text x="200" y="196" font-family="Arial, sans-serif" font-size="18" font-weight="bold" fill="#0f172a" text-anchor="middle">${subtitle}</text>
    <text x="200" y="222" font-family="Arial, sans-serif" font-size="12" fill="#64748b" text-anchor="middle">Smart Lost &amp; Found Sample</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

function bigrams(str) {
  const clean = String(str || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (clean.length < 2) return new Set(clean ? [clean] : []);
  const set = new Set();
  for (let i = 0; i < clean.length - 1; i += 1) {
    set.add(clean.slice(i, i + 2));
  }
  return set;
}

function jaccardSets(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function textSimilarity(a, b) {
  const normA = String(a || '').toLowerCase().trim();
  const normB = String(b || '').toLowerCase().trim();
  if (!normA || !normB) return 0;
  if (normA === normB) return 1;

  const tokenScore = jaccardSets(new Set(tokenize(normA)), new Set(tokenize(normB)));
  const diceScore = jaccardSets(bigrams(normA), bigrams(normB));
  const substringBoost = normA.includes(normB) || normB.includes(normA) ? 0.15 : 0;
  return Math.min(1, 0.65 * tokenScore + 0.35 * diceScore + substringBoost);
}

export function computeItemMatchScore(source, candidate) {
  const nameScore = textSimilarity(source.itemName, candidate.itemName);
  const categoryScore =
    String(source.category || '').trim().toLowerCase() ===
    String(candidate.category || '').trim().toLowerCase()
      ? 1
      : 0;
  const descScore = jaccardSets(
    new Set(tokenize(source.description)),
    new Set(tokenize(candidate.description))
  );
  const srcLoc = source.lostLocation || source.foundLocation || '';
  const candLoc = candidate.lostLocation || candidate.foundLocation || '';
  const locationScore = textSimilarity(srcLoc, candLoc);

  // Weighted formula: 35% item name + 25% category + 25% description + 15% location
  const combinedScore = Number(
    (0.35 * nameScore + 0.25 * categoryScore + 0.25 * descScore + 0.15 * locationScore).toFixed(4)
  );
  const metadataScore = Number(
    (0.5 * categoryScore + 0.25 * locationScore + 0.25 * descScore).toFixed(4)
  );

  return {
    nameScore: Number(nameScore.toFixed(4)),
    categoryScore,
    descriptionScore: Number(descScore.toFixed(4)),
    locationScore: Number(locationScore.toFixed(4)),
    imageSimilarity: Number(nameScore.toFixed(4)),
    metadataScore,
    combinedScore,
  };
}

function createInitialData() {
  const now = Date.now();
  const day = 86400000;

  const adminId = 'usr_admin_01';
  const studentAId = 'usr_student_01';
  const studentBId = 'usr_student_02';

  const users = [
    {
      _id: adminId,
      fullName: 'Campus Administrator',
      email: 'admin@campus.edu',
      password: 'Admin@123',
      role: 'admin',
      phone: '+91-9800000001',
      department: 'Student Affairs',
      isActive: true,
      createdAt: new Date(now - 14 * day).toISOString(),
      updatedAt: new Date(now - 14 * day).toISOString(),
    },
    {
      _id: studentAId,
      fullName: 'Aarav Sharma',
      email: 'aarav@campus.edu',
      password: 'Student@123',
      role: 'user',
      phone: '+91-9800000002',
      department: 'Computer Science',
      isActive: true,
      createdAt: new Date(now - 10 * day).toISOString(),
      updatedAt: new Date(now - 10 * day).toISOString(),
    },
    {
      _id: studentBId,
      fullName: 'Priya Nair',
      email: 'priya@campus.edu',
      password: 'Student@123',
      role: 'user',
      phone: '+91-9800000003',
      department: 'Electronics Engineering',
      isActive: true,
      createdAt: new Date(now - 8 * day).toISOString(),
      updatedAt: new Date(now - 8 * day).toISOString(),
    },
  ];

  const lostItems = [
    {
      _id: 'lost_id_01',
      itemName: 'College Student ID Card',
      category: 'ID Card / Documents',
      description: 'Blue lanyard with laminated engineering student ID card misplaced near reading hall desk.',
      lostDate: new Date(now - 2 * day).toISOString(),
      lostLocation: 'Central Library 2nd Floor',
      imageUrl: svgDataUrl('#eff6ff', '#2563eb', 'ID', 'College Student ID Card'),
      status: 'matched',
      reportedBy: studentAId,
      createdAt: new Date(now - 2 * day).toISOString(),
      updatedAt: new Date(now - 1 * day).toISOString(),
    },
    {
      _id: 'lost_earbuds_02',
      itemName: 'Sony Black Wireless Earbuds',
      category: 'Electronics',
      description: 'Matte black Sony wireless earbuds charging case with small blue sticker inside CS lab.',
      lostDate: new Date(now - 3 * day).toISOString(),
      lostLocation: 'Computer Science Lab 3',
      imageUrl: svgDataUrl('#eef2ff', '#4f46e5', 'AUDIO', 'Sony Wireless Earbuds'),
      status: 'matched',
      reportedBy: studentAId,
      createdAt: new Date(now - 3 * day).toISOString(),
      updatedAt: new Date(now - 2 * day).toISOString(),
    },
    {
      _id: 'lost_backpack_03',
      itemName: 'Navy Laptop Backpack',
      category: 'Bag / Backpack',
      description: 'Dark navy laptop backpack with silver zippers and stainless bottle side pocket.',
      lostDate: new Date(now - 4 * day).toISOString(),
      lostLocation: 'Engineering Cafeteria',
      imageUrl: svgDataUrl('#f1f5f9', '#334155', 'BAG', 'Navy Laptop Backpack'),
      status: 'open',
      reportedBy: studentBId,
      createdAt: new Date(now - 4 * day).toISOString(),
      updatedAt: new Date(now - 4 * day).toISOString(),
    },
  ];

  const foundItems = [
    {
      _id: 'found_id_01',
      itemName: 'Student ID Card with Blue Lanyard',
      category: 'ID Card / Documents',
      description: 'Found a laminated college student ID card on a blue lanyard beside reading room desk 14.',
      foundDate: new Date(now - 1 * day).toISOString(),
      foundLocation: 'Central Library Reading Room',
      imageUrl: svgDataUrl('#ecfeff', '#0284c7', 'ID', 'Found Student ID Card'),
      status: 'matched',
      reportedBy: studentBId,
      createdAt: new Date(now - 1 * day).toISOString(),
      updatedAt: new Date(now - 1 * day).toISOString(),
    },
    {
      _id: 'found_earbuds_02',
      itemName: 'Black Sony Earbuds Charging Case',
      category: 'Electronics',
      description: 'Found matte black Sony wireless earbuds case with blue sticker near workstation 12.',
      foundDate: new Date(now - 2 * day).toISOString(),
      foundLocation: 'Computer Science Lab 3',
      imageUrl: svgDataUrl('#f0fdf4', '#059669', 'AUDIO', 'Found Earbuds Case'),
      status: 'matched',
      reportedBy: studentBId,
      createdAt: new Date(now - 2 * day).toISOString(),
      updatedAt: new Date(now - 2 * day).toISOString(),
    },
    {
      _id: 'found_wallet_03',
      itemName: 'Brown Leather Wallet',
      category: 'Wallet / Purse',
      description: 'Bifold brown leather wallet found near main auditorium entrance stairs.',
      foundDate: new Date(now - 1 * day).toISOString(),
      foundLocation: 'Main Auditorium Lobby',
      imageUrl: svgDataUrl('#fffbeb', '#d97706', 'WALLET', 'Brown Leather Wallet'),
      status: 'open',
      reportedBy: studentAId,
      createdAt: new Date(now - 1 * day).toISOString(),
      updatedAt: new Date(now - 1 * day).toISOString(),
    },
  ];

  const matches = [];
  for (const lost of lostItems) {
    for (const found of foundItems) {
      const scores = computeItemMatchScore(lost, found);
      if (scores.combinedScore >= 0.4) {
        matches.push({
          _id: makeId('match'),
          lostItem: lost._id,
          foundItem: found._id,
          ...scores,
          matchStatus: 'Match Found',
          modelName: 'Smart Metadata & Text Matcher v1',
          createdAt: new Date(now - day).toISOString(),
          updatedAt: new Date(now - day).toISOString(),
        });
      }
    }
  }

  const claims = [
    {
      _id: 'claim_sample_01',
      itemType: 'found',
      lostItem: null,
      foundItem: 'found_id_01',
      claimant: studentAId,
      proofOfOwnership: 'Engineering CS 3rd year ID card belonging to Aarav Sharma with blue strap.',
      contactInfo: '+91-9800000002',
      status: 'pending',
      adminRemarks: '',
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date(now - 12 * 3600000).toISOString(),
      updatedAt: new Date(now - 12 * 3600000).toISOString(),
    },
  ];

  const notifications = [
    {
      _id: 'notif_01',
      user: studentAId,
      title: 'Match Found: Student ID Card',
      message: 'Potential match found between your "College Student ID Card" and a found report at Central Library.',
      type: 'match',
      relatedId: 'found_id_01',
      isRead: false,
      createdAt: new Date(now - 18 * 3600000).toISOString(),
    },
    {
      _id: 'notif_02',
      user: studentBId,
      title: 'New Ownership Claim Submitted',
      message: 'Aarav Sharma submitted a claim for your found report "Student ID Card with Blue Lanyard".',
      type: 'claim',
      relatedId: 'claim_sample_01',
      isRead: false,
      createdAt: new Date(now - 12 * 3600000).toISOString(),
    },
    {
      _id: 'notif_03',
      user: adminId,
      title: 'Pending Claim Review',
      message: '1 ownership claim is awaiting admin verification in Claim Management.',
      type: 'claim',
      relatedId: 'claim_sample_01',
      isRead: false,
      createdAt: new Date(now - 10 * 3600000).toISOString(),
    },
  ];

  return { users, lostItems, foundItems, matches, claims, notifications };
}

export function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.lostItems)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to initial seed data
  }
  const initial = createInitialData();
  saveDb(initial);
  return initial;
}

export function saveDb(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetDemoDb() {
  const initial = createInitialData();
  saveDb(initial);
  return initial;
}

export async function fileToCompressedDataUrl(file) {
  if (!file) return '';
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result || ''));
      img.onload = () => {
        const maxDim = 640;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password: _password, ...rest } = user;
  return rest;
}

function getCurrentUser(db) {
  const token = localStorage.getItem('slf_token') || '';
  if (!token.startsWith('demo-token-')) return null;
  const userId = token.replace('demo-token-', '');
  return db.users.find((u) => u._id === userId) || null;
}

function hydrateReporter(db, item) {
  const reporter = db.users.find((u) => u._id === item.reportedBy);
  return {
    ...item,
    reportedBy: reporter
      ? {
          _id: reporter._id,
          fullName: reporter.fullName,
          email: reporter.email,
          department: reporter.department || '',
        }
      : { _id: item.reportedBy, fullName: 'Campus User', email: '' },
  };
}

function hydrateClaim(db, claim) {
  const lostObj = claim.lostItem ? db.lostItems.find((i) => i._id === claim.lostItem) || null : null;
  const foundObj = claim.foundItem ? db.foundItems.find((i) => i._id === claim.foundItem) || null : null;
  const claimant = db.users.find((u) => u._id === claim.claimant);
  return {
    ...claim,
    lostItem: lostObj,
    foundItem: foundObj,
    item: claim.itemType === 'found' ? foundObj : lostObj,
    claimant: claimant ? sanitizeUser(claimant) : null,
  };
}

function createError(status, message) {
  const err = new Error(message);
  err.response = { status, data: { success: false, message } };
  return err;
}

function requireAuthUser(db) {
  const user = getCurrentUser(db);
  if (!user) throw createError(401, 'Authentication required. Please log in.');
  if (!user.isActive) throw createError(403, 'Account is suspended.');
  return user;
}

function requireAdminUser(db) {
  const user = requireAuthUser(db);
  if (user.role !== 'admin') throw createError(403, 'Admin privileges required.');
  return user;
}

function recomputeMatchesForItem(db, item, itemType, threshold = 0.4) {
  const isLost = itemType === 'lost';
  const candidates = isLost ? db.foundItems : db.lostItems;
  const results = [];

  for (const cand of candidates) {
    if (cand.status === 'flagged' || cand.status === 'closed') continue;
    const scores = computeItemMatchScore(item, cand);
    if (scores.combinedScore >= threshold) {
      const lostId = isLost ? item._id : cand._id;
      const foundId = isLost ? cand._id : item._id;
      const existingIdx = db.matches.findIndex(
        (m) => m.lostItem === lostId && m.foundItem === foundId
      );
      const record = {
        _id: existingIdx >= 0 ? db.matches[existingIdx]._id : makeId('match'),
        lostItem: lostId,
        foundItem: foundId,
        ...scores,
        matchStatus: 'Match Found',
        modelName: 'Smart Metadata & Text Matcher v1',
        createdAt: existingIdx >= 0 ? db.matches[existingIdx].createdAt : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        db.matches[existingIdx] = record;
      } else {
        db.matches.push(record);
      }
      results.push({
        _id: record._id,
        matchedItemType: isLost ? 'found' : 'lost',
        matchedItem: hydrateReporter(db, cand),
        matchStatus: 'Match Found',
        ...scores,
        modelName: record.modelName,
        updatedAt: record.updatedAt,
      });
    }
  }

  results.sort((a, b) => b.combinedScore - a.combinedScore);
  if (results.length > 0 && item.status === 'open') {
    item.status = 'matched';
    db.notifications.unshift({
      _id: makeId('notif'),
      user: item.reportedBy,
      title: `Match Found for "${item.itemName}"`,
      message: `Found ${results.length} potential match(es) (${Math.round(results[0].combinedScore * 100)}% top score).`,
      type: 'match',
      relatedId: item._id,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  }
  return results;
}

function parseItemPayload(body) {
  if (body instanceof FormData) {
    const obj = {};
    for (const [k, v] of body.entries()) {
      obj[k] = v;
    }
    return obj;
  }
  return body || {};
}

function filterItems(list, params = {}, type = 'lost', currentUserId = null) {
  const locationField = type === 'lost' ? 'lostLocation' : 'foundLocation';
  const dateField = type === 'lost' ? 'lostDate' : 'foundDate';

  return list
    .filter((item) => {
      if (params.mine === 'true' && currentUserId && item.reportedBy !== currentUserId) return false;
      if (params.category && item.category !== params.category) return false;
      if (params.status && item.status !== params.status) return false;
      if (params.location) {
        const loc = String(item[locationField] || '').toLowerCase();
        if (!loc.includes(String(params.location).toLowerCase().trim())) return false;
      }
      if (params.search) {
        const q = String(params.search).toLowerCase().trim();
        const hay = `${item.itemName} ${item.description} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (params.dateFrom) {
        if (new Date(item[dateField]) < new Date(params.dateFrom)) return false;
      }
      if (params.dateTo) {
        const end = new Date(params.dateTo);
        end.setHours(23, 59, 59, 999);
        if (new Date(item[dateField]) > end) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function dispatchLocalRequest(method, rawUrl, body = null, config = {}) {
  const [pathname, queryStr] = rawUrl.split('?');
  const path = pathname.startsWith('/api') ? pathname.slice(4) : pathname;
  const searchParams = new URLSearchParams(queryStr || '');
  const params = { ...(config.params || {}) };
  for (const [k, v] of searchParams.entries()) {
    params[k] = v;
  }

  const db = loadDb();

  // Public stats
  if (method === 'GET' && path === '/stats/public') {
    const returnedLost = db.lostItems.filter((i) => i.status === 'returned').length;
    const returnedFound = db.foundItems.filter((i) => i.status === 'returned').length;
    return {
      data: {
        success: true,
        data: {
          totalLostItems: db.lostItems.length,
          totalFoundItems: db.foundItems.length,
          returnedItems: returnedLost + returnedFound,
        },
      },
    };
  }

  // Auth
  if (method === 'POST' && path === '/auth/register') {
    const email = String(body?.email || '').toLowerCase().trim();
    const fullName = String(body?.fullName || '').trim();
    const password = String(body?.password || '');
    if (fullName.length < 2 || !email.includes('@') || password.length < 6) {
      throw createError(400, 'Please enter a valid name, email, and 6+ character password.');
    }
    if (db.users.some((u) => u.email === email)) {
      throw createError(409, 'An account with this email already exists.');
    }
    const newUser = {
      _id: makeId('usr'),
      fullName,
      email,
      password,
      role: 'user',
      phone: '',
      department: '',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.users.push(newUser);
    db.notifications.unshift({
      _id: makeId('notif'),
      user: newUser._id,
      title: 'Welcome to Smart Lost & Found',
      message: 'Your demo account is ready. Report an item or browse existing matches.',
      type: 'system',
      relatedId: null,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    return {
      data: {
        success: true,
        data: { token: `demo-token-${newUser._id}`, user: sanitizeUser(newUser) },
      },
    };
  }

  if (method === 'POST' && path === '/auth/login') {
    const email = String(body?.email || '').toLowerCase().trim();
    const password = String(body?.password || '');
    const user = db.users.find((u) => u.email === email && u.password === password);
    if (!user) throw createError(401, 'Invalid email or password.');
    if (!user.isActive) throw createError(403, 'Your account has been suspended.');
    return {
      data: {
        success: true,
        data: { token: `demo-token-${user._id}`, user: sanitizeUser(user) },
      },
    };
  }

  if (method === 'GET' && path === '/auth/me') {
    const user = requireAuthUser(db);
    return { data: { success: true, data: { user: sanitizeUser(user) } } };
  }

  // Profile
  if (method === 'GET' && path === '/users/profile') {
    const user = requireAuthUser(db);
    return { data: { success: true, data: { user: sanitizeUser(user) } } };
  }

  if (method === 'PUT' && path === '/users/profile') {
    const user = requireAuthUser(db);
    if (typeof body?.fullName === 'string' && body.fullName.trim()) user.fullName = body.fullName.trim();
    if (typeof body?.phone === 'string') user.phone = body.phone.trim();
    if (typeof body?.department === 'string') user.department = body.department.trim();
    user.updatedAt = new Date().toISOString();
    saveDb(db);
    return { data: { success: true, data: { user: sanitizeUser(user) } } };
  }

  // Lost & Found Items
  const itemCollectionMatch = path.match(/^\/items\/(lost|found)(?:\/([^/]+))?$/);
  if (itemCollectionMatch) {
    const type = itemCollectionMatch[1];
    const itemId = itemCollectionMatch[2];
    const isLost = type === 'lost';
    const collection = isLost ? db.lostItems : db.foundItems;
    const dateKey = isLost ? 'lostDate' : 'foundDate';
    const locKey = isLost ? 'lostLocation' : 'foundLocation';

    if (method === 'GET' && !itemId) {
      let currentUserId = null;
      if (params.mine === 'true') {
        const user = requireAuthUser(db);
        currentUserId = user._id;
      }
      const filtered = filterItems(collection, params, type, currentUserId).map((i) =>
        hydrateReporter(db, i)
      );
      return { data: { success: true, data: { count: filtered.length, items: filtered } } };
    }

    if (method === 'GET' && itemId) {
      const found = collection.find((i) => i._id === itemId);
      if (!found) throw createError(404, 'Item report not found.');
      return { data: { success: true, data: { item: hydrateReporter(db, found) } } };
    }

    if (method === 'POST' && !itemId) {
      const user = requireAuthUser(db);
      const payload = parseItemPayload(body);
      let imageUrl = payload.imageUrl || '';
      if (payload.image instanceof File) {
        imageUrl = await fileToCompressedDataUrl(payload.image);
      }
      if (!imageUrl) {
        imageUrl = svgDataUrl('#eff6ff', '#2563eb', isLost ? 'LOST' : 'FOUND', payload.itemName || 'Item');
      }

      const newItem = {
        _id: makeId(type),
        itemName: String(payload.itemName || '').trim(),
        category: String(payload.category || 'Other'),
        description: String(payload.description || '').trim(),
        [dateKey]: payload[dateKey] ? new Date(payload[dateKey]).toISOString() : new Date().toISOString(),
        [locKey]: String(payload[locKey] || '').trim(),
        imageUrl,
        status: 'open',
        reportedBy: user._id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      collection.unshift(newItem);
      recomputeMatchesForItem(db, newItem, type, 0.4);
      saveDb(db);
      return { data: { success: true, data: { item: hydrateReporter(db, newItem) } } };
    }

    if (method === 'PUT' && itemId) {
      const user = requireAuthUser(db);
      const item = collection.find((i) => i._id === itemId);
      if (!item) throw createError(404, 'Item report not found.');
      if (item.reportedBy !== user._id && user.role !== 'admin') {
        throw createError(403, 'Permission denied.');
      }
      const payload = parseItemPayload(body);
      if (payload.itemName !== undefined) item.itemName = String(payload.itemName).trim();
      if (payload.category !== undefined) item.category = payload.category;
      if (payload.description !== undefined) item.description = String(payload.description).trim();
      if (payload[dateKey] !== undefined) item[dateKey] = new Date(payload[dateKey]).toISOString();
      if (payload[locKey] !== undefined) item[locKey] = String(payload[locKey]).trim();
      if (payload.status !== undefined && user.role === 'admin') item.status = payload.status;
      if (payload.image instanceof File) {
        item.imageUrl = await fileToCompressedDataUrl(payload.image);
      }
      item.updatedAt = new Date().toISOString();
      recomputeMatchesForItem(db, item, type, 0.4);
      saveDb(db);
      return { data: { success: true, data: { item: hydrateReporter(db, item) } } };
    }

    if (method === 'DELETE' && itemId) {
      const user = requireAuthUser(db);
      const idx = collection.findIndex((i) => i._id === itemId);
      if (idx < 0) throw createError(404, 'Item report not found.');
      if (collection[idx].reportedBy !== user._id && user.role !== 'admin') {
        throw createError(403, 'Permission denied.');
      }
      collection.splice(idx, 1);
      db.matches = db.matches.filter((m) => (isLost ? m.lostItem !== itemId : m.foundItem !== itemId));
      db.claims = db.claims.filter((c) => (isLost ? c.lostItem !== itemId : c.foundItem !== itemId));
      saveDb(db);
      return { data: { success: true, message: 'Item report deleted.' } };
    }
  }

  // Matches
  if (method === 'POST' && path === '/matches/compare') {
    requireAuthUser(db);
    const { itemId, itemType = 'lost', threshold = 0.4 } = body || {};
    const isLost = itemType === 'lost';
    const sourceItem = (isLost ? db.lostItems : db.foundItems).find((i) => i._id === itemId);
    if (!sourceItem) throw createError(404, 'Source item report not found.');

    const matches = recomputeMatchesForItem(db, sourceItem, itemType, Number(threshold));
    saveDb(db);
    return {
      data: {
        success: true,
        data: {
          sourceItem: { ...hydrateReporter(db, sourceItem), itemType },
          matches,
          aiService: {
            status: 'online',
            model: 'Smart Metadata & Text Matcher v1',
            threshold: Number(threshold),
          },
        },
      },
    };
  }

  if (method === 'GET' && path === '/matches') {
    const user = requireAuthUser(db);
    const myLostIds = new Set(db.lostItems.filter((i) => i.reportedBy === user._id).map((i) => i._id));
    const myFoundIds = new Set(db.foundItems.filter((i) => i.reportedBy === user._id).map((i) => i._id));

    const hydrated = db.matches
      .filter((m) =>
        user.role === 'admin' ? true : myLostIds.has(m.lostItem) || myFoundIds.has(m.foundItem)
      )
      .map((m) => {
        const lost = db.lostItems.find((i) => i._id === m.lostItem);
        const found = db.foundItems.find((i) => i._id === m.foundItem);
        if (!lost || !found) return null;
        return {
          ...m,
          matchStatus: 'Match Found',
          matchedItemType: 'found',
          matchedItem: hydrateReporter(db, found),
          lostItem: hydrateReporter(db, lost),
          foundItem: hydrateReporter(db, found),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.combinedScore - a.combinedScore);

    return {
      data: {
        success: true,
        data: {
          matches: hydrated,
          aiService: { status: 'online', model: 'Smart Metadata & Text Matcher v1' },
        },
      },
    };
  }

  const singleMatch = path.match(/^\/matches\/([^/]+)$/);
  if (method === 'GET' && singleMatch) {
    requireAuthUser(db);
    const id = singleMatch[1];
    const itemType = params.itemType === 'found' ? 'found' : 'lost';
    const isLost = itemType === 'lost';
    const sourceItem = (isLost ? db.lostItems : db.foundItems).find((i) => i._id === id);
    if (!sourceItem) throw createError(404, 'Item not found.');

    const matches = db.matches
      .filter((m) => (isLost ? m.lostItem === id : m.foundItem === id))
      .map((m) => {
        const target = isLost
          ? db.foundItems.find((i) => i._id === m.foundItem)
          : db.lostItems.find((i) => i._id === m.lostItem);
        if (!target) return null;
        return {
          ...m,
          matchStatus: 'Match Found',
          matchedItemType: isLost ? 'found' : 'lost',
          matchedItem: hydrateReporter(db, target),
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.combinedScore - a.combinedScore);

    return {
      data: {
        success: true,
        data: {
          sourceItem: { ...hydrateReporter(db, sourceItem), itemType },
          matches,
          aiService: { status: 'online', model: 'Smart Metadata & Text Matcher v1' },
        },
      },
    };
  }

  // Claims
  if (method === 'POST' && path === '/claims') {
    const user = requireAuthUser(db);
    const { itemId, itemType = 'found', proofOfOwnership, contactInfo = '' } = body || {};
    const isFound = itemType === 'found';
    const targetItem = (isFound ? db.foundItems : db.lostItems).find((i) => i._id === itemId);
    if (!targetItem) throw createError(404, 'Target item report not found.');
    if (targetItem.reportedBy === user._id) {
      throw createError(400, 'You cannot submit a claim on your own report.');
    }
    if (String(proofOfOwnership || '').trim().length < 10) {
      throw createError(400, 'Proof of ownership must be at least 10 characters.');
    }
    const duplicate = db.claims.find(
      (c) =>
        c.claimant === user._id &&
        c.itemType === itemType &&
        (isFound ? c.foundItem === itemId : c.lostItem === itemId) &&
        ['pending', 'approved'].includes(c.status)
    );
    if (duplicate) throw createError(409, 'You already have an active claim for this item.');

    const claim = {
      _id: makeId('claim'),
      itemType,
      lostItem: isFound ? null : itemId,
      foundItem: isFound ? itemId : null,
      claimant: user._id,
      proofOfOwnership: String(proofOfOwnership).trim(),
      contactInfo: String(contactInfo || '').trim(),
      status: 'pending',
      adminRemarks: '',
      reviewedBy: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.claims.unshift(claim);
    db.notifications.unshift({
      _id: makeId('notif'),
      user: targetItem.reportedBy,
      title: 'New Ownership Claim Submitted',
      message: `${user.fullName} submitted a claim for "${targetItem.itemName}".`,
      type: 'claim',
      relatedId: claim._id,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    return { data: { success: true, data: { claim: hydrateClaim(db, claim) } } };
  }

  if (method === 'GET' && path === '/claims/my') {
    const user = requireAuthUser(db);
    const claims = db.claims
      .filter((c) => c.claimant === user._id)
      .map((c) => hydrateClaim(db, c))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { data: { success: true, data: { claims } } };
  }

  const claimStatusMatch = path.match(/^\/claims\/([^/]+)\/status$/);
  if (method === 'PUT' && claimStatusMatch) {
    const admin = requireAdminUser(db);
    const claimId = claimStatusMatch[1];
    const claim = db.claims.find((c) => c._id === claimId);
    if (!claim) throw createError(404, 'Claim not found.');

    const { status, adminRemarks = '' } = body || {};
    if (!['approved', 'rejected', 'returned'].includes(status)) {
      throw createError(400, 'Invalid claim status.');
    }

    claim.status = status;
    claim.adminRemarks = String(adminRemarks).trim();
    claim.reviewedBy = admin._id;
    claim.reviewedAt = new Date().toISOString();
    claim.updatedAt = new Date().toISOString();

    const targetCollection = claim.itemType === 'found' ? db.foundItems : db.lostItems;
    const targetId = claim.itemType === 'found' ? claim.foundItem : claim.lostItem;
    const targetItem = targetCollection.find((i) => i._id === targetId);
    if (targetItem) {
      targetItem.status = status === 'approved' ? 'claimed' : status === 'returned' ? 'returned' : 'open';
      targetItem.updatedAt = new Date().toISOString();
    }

    db.notifications.unshift({
      _id: makeId('notif'),
      user: claim.claimant,
      title: `Claim ${status.charAt(0).toUpperCase() + status.slice(1)}`,
      message: `Your claim request has been ${status}.${claim.adminRemarks ? ` Remarks: ${claim.adminRemarks}` : ''}`,
      type: 'claim',
      relatedId: claim._id,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
    saveDb(db);
    return { data: { success: true, data: { claim: hydrateClaim(db, claim) } } };
  }

  // Notifications
  if (method === 'GET' && path === '/notifications') {
    const user = requireAuthUser(db);
    const notifications = db.notifications
      .filter((n) => n.user === user._id)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { data: { success: true, data: { notifications } } };
  }

  const notifMatch = path.match(/^\/notifications\/([^/]+)\/read$/);
  if (method === 'PUT' && notifMatch) {
    const user = requireAuthUser(db);
    const notif = db.notifications.find((n) => n._id === notifMatch[1] && n.user === user._id);
    if (!notif) throw createError(404, 'Notification not found.');
    notif.isRead = true;
    saveDb(db);
    return { data: { success: true, data: { notification: notif } } };
  }

  // Admin
  if (method === 'GET' && path === '/admin/dashboard') {
    requireAdminUser(db);
    const catMap = new Map();
    for (const item of [...db.lostItems, ...db.foundItems]) {
      catMap.set(item.category, (catMap.get(item.category) || 0) + 1);
    }
    const categoryBreakdown = Array.from(catMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    return {
      data: {
        success: true,
        data: {
          totals: {
            users: db.users.length,
            lostItems: db.lostItems.length,
            foundItems: db.foundItems.length,
            pendingClaims: db.claims.filter((c) => c.status === 'pending').length,
            returnedItems:
              db.lostItems.filter((i) => i.status === 'returned').length +
              db.foundItems.filter((i) => i.status === 'returned').length,
            flaggedItems:
              db.lostItems.filter((i) => i.status === 'flagged').length +
              db.foundItems.filter((i) => i.status === 'flagged').length,
            aiMatches: db.matches.length,
          },
          categoryBreakdown,
        },
      },
    };
  }

  if (method === 'GET' && path === '/admin/users') {
    requireAdminUser(db);
    return {
      data: {
        success: true,
        data: {
          users: db.users
            .map(sanitizeUser)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
        },
      },
    };
  }

  const adminUserMatch = path.match(/^\/admin\/users\/([^/]+)$/);
  if (method === 'PUT' && adminUserMatch) {
    const admin = requireAdminUser(db);
    if (adminUserMatch[1] === admin._id) {
      throw createError(400, 'Cannot modify your own admin role or status.');
    }
    const target = db.users.find((u) => u._id === adminUserMatch[1]);
    if (!target) throw createError(404, 'User not found.');
    if (typeof body?.isActive === 'boolean') target.isActive = body.isActive;
    if (body?.role === 'user' || body?.role === 'admin') target.role = body.role;
    target.updatedAt = new Date().toISOString();
    saveDb(db);
    return { data: { success: true, data: { user: sanitizeUser(target) } } };
  }

  if (method === 'GET' && path === '/admin/items') {
    requireAdminUser(db);
    const items = [
      ...db.lostItems.map((i) => ({ ...hydrateReporter(db, i), itemType: 'lost' })),
      ...db.foundItems.map((i) => ({ ...hydrateReporter(db, i), itemType: 'found' })),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { data: { success: true, data: { items } } };
  }

  if (method === 'GET' && path === '/admin/claims') {
    requireAdminUser(db);
    const claims = db.claims
      .map((c) => hydrateClaim(db, c))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return { data: { success: true, data: { claims } } };
  }

  throw createError(404, `Endpoint not found: ${method} ${path}`);
}
