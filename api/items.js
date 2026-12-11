const {
  handlePreflight,
  sendJson,
  parseJsonBody,
  getParsedUrl,
  getNormalizedRoute,
  isValidUuid,
  handleApiError,
} = require('./_lib/http');
const { getStore } = require('./_lib/supabase');
const { authenticateRequest, optionalAuthenticateRequest } = require('./_lib/auth');
const { mapLostItem, mapFoundItem } = require('./_lib/mappers');
const { computeItemMatchScore } = require('./_lib/matcher');

const ITEM_CATEGORIES = new Set([
  'ID Card / Documents',
  'Electronics',
  'Wallet / Purse',
  'Keys',
  'Bag / Backpack',
  'Watch / Jewelry',
  'Books / Stationery',
  'Clothing / Accessories',
  'Other',
]);

const ITEM_STATUSES = new Set(['open', 'matched', 'claimed', 'returned', 'flagged', 'closed']);

async function recomputeMatches(store, itemRow, itemType, userId) {
  const isLost = itemType === 'lost';
  const oppositeType = isLost ? 'found' : 'lost';
  const threshold = Number(process.env.MATCH_THRESHOLD || '0.40');

  const { rows: candidates } = await store.listItems(oppositeType, {
    statuses: ['open', 'matched', 'claimed'],
  });

  const matched = [];
  for (const cand of candidates) {
    const scores = computeItemMatchScore(itemRow, cand);
    if (scores.combinedScore >= threshold) {
      const lostItemId = isLost ? itemRow.id : cand.id;
      const foundItemId = isLost ? cand.id : itemRow.id;
      await store.upsertMatchResult({
        lostItemId,
        foundItemId,
        ...scores,
        triggeredBy: userId,
      });
      matched.push({ cand, scores });
    }
  }

  if (matched.length > 0 && itemRow.status === 'open') {
    await store.updateItem(itemType, itemRow.id, { status: 'matched' });
    itemRow.status = 'matched';
    await store.createNotification({
      userId: itemRow.reported_by,
      title: 'Potential Match Found',
      message: `Matching engine found ${matched.length} potential match(es) for "${itemRow.item_name}".`,
      type: 'match',
      relatedId: itemRow.id,
    });
  }
}

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  try {
    const route = getNormalizedRoute(req);
    const match = route.match(/^\/items\/(lost|found)(?:\/([^/]+))?$/);
    if (!match) {
      return sendJson(res, 404, { success: false, message: `Route not found: ${req.method} ${route}` });
    }

    const type = match[1];
    const itemId = match[2] || null;
    const isLost = type === 'lost';
    const mapItem = isLost ? mapLostItem : mapFoundItem;
    const dateField = isLost ? 'lostDate' : 'foundDate';
    const locationField = isLost ? 'lostLocation' : 'foundLocation';

    const store = getStore();
    const parsedUrl = getParsedUrl(req);

    // List items
    if (req.method === 'GET' && !itemId) {
      const sp = parsedUrl.searchParams;
      let reportedBy = null;
      if (sp.get('mine') === 'true') {
        const user = await authenticateRequest(req, store);
        reportedBy = user.id;
      } else {
        await optionalAuthenticateRequest(req, store);
      }

      const filters = {
        reportedBy,
        category: sp.get('category') || undefined,
        status: sp.get('status') || undefined,
        location: sp.get('location') || undefined,
        search: sp.get('search') || undefined,
        dateFrom: sp.get('dateFrom') || undefined,
        dateTo: sp.get('dateTo') || undefined,
      };

      const { rows, usersMap } = await store.listItems(type, filters);
      const items = rows.map((row) => mapItem(row, usersMap.get(row.reported_by) || null));

      return sendJson(res, 200, {
        success: true,
        data: { count: items.length, items },
      });
    }

    // Create item
    if (req.method === 'POST' && !itemId) {
      const user = await authenticateRequest(req, store);
      const body = await parseJsonBody(req);

      const itemName = String(body.itemName || '').trim();
      const category = String(body.category || '').trim();
      const description = String(body.description || '').trim();
      const rawDate = body[dateField];
      const location = String(body[locationField] || '').trim();
      const imageData = body.imageData || '';
      const rawImageUrl = String(body.imageUrl || '').trim();

      if (!itemName || itemName.length > 120) {
        return sendJson(res, 400, { success: false, message: 'Valid item name (1-120 chars) is required.' });
      }
      if (!ITEM_CATEGORIES.has(category)) {
        return sendJson(res, 400, { success: false, message: 'Invalid item category.' });
      }
      if (description.length < 5 || description.length > 2000) {
        return sendJson(res, 400, { success: false, message: 'Description must be 5-2000 characters.' });
      }
      if (!rawDate || Number.isNaN(Date.parse(rawDate))) {
        return sendJson(res, 400, { success: false, message: `Valid ${dateField} is required.` });
      }
      if (!location || location.length > 200) {
        return sendJson(res, 400, { success: false, message: `Valid ${locationField} is required.` });
      }
      if (!imageData && !rawImageUrl) {
        return sendJson(res, 400, {
          success: false,
          message: 'An item image (JPG, PNG, or WEBP) is required.',
        });
      }

      const imageUrl = imageData
        ? await store.uploadItemImage({
            imageData,
            imageMimeType: body.imageMimeType,
            folder: type,
          })
        : rawImageUrl;

      const { row, reporter } = await store.createItem(type, {
        itemName,
        category,
        description,
        date: new Date(rawDate).toISOString().split('T')[0],
        location,
        imageUrl,
        reportedBy: user.id,
      });

      await recomputeMatches(store, row, type, user.id);

      return sendJson(res, 201, {
        success: true,
        message: `${isLost ? 'Lost' : 'Found'} item reported successfully.`,
        data: { item: mapItem(row, reporter) },
      });
    }

    // Single item operations require valid UUID
    if (!isValidUuid(itemId)) {
      return sendJson(res, 400, { success: false, message: 'Invalid item identifier format.' });
    }

    if (req.method === 'GET' && itemId) {
      const { row, reporter } = await store.findItemById(type, itemId);
      if (!row) {
        return sendJson(res, 404, {
          success: false,
          message: `${isLost ? 'Lost' : 'Found'} item report not found.`,
        });
      }
      return sendJson(res, 200, {
        success: true,
        data: { item: mapItem(row, reporter) },
      });
    }

    if (req.method === 'PUT' && itemId) {
      const user = await authenticateRequest(req, store);
      const { row: existing } = await store.findItemById(type, itemId);
      if (!existing) {
        return sendJson(res, 404, {
          success: false,
          message: `${isLost ? 'Lost' : 'Found'} item report not found.`,
        });
      }

      const isOwner = existing.reported_by === user.id;
      const isAdmin = user.role === 'admin';
      if (!isOwner && !isAdmin) {
        return sendJson(res, 403, {
          success: false,
          message: 'You do not have permission to edit this report.',
        });
      }

      const body = await parseJsonBody(req);
      const updates = {};

      if (body.itemName !== undefined) {
        const name = String(body.itemName).trim();
        if (!name || name.length > 120) {
          return sendJson(res, 400, { success: false, message: 'Invalid item name.' });
        }
        updates.itemName = name;
      }
      if (body.category !== undefined) {
        if (!ITEM_CATEGORIES.has(body.category)) {
          return sendJson(res, 400, { success: false, message: 'Invalid item category.' });
        }
        updates.category = body.category;
      }
      if (body.description !== undefined) {
        const desc = String(body.description).trim();
        if (desc.length < 5) {
          return sendJson(res, 400, { success: false, message: 'Description must be at least 5 characters.' });
        }
        updates.description = desc;
      }
      if (body[dateField] !== undefined) {
        if (Number.isNaN(Date.parse(body[dateField]))) {
          return sendJson(res, 400, { success: false, message: `Invalid ${dateField}.` });
        }
        updates.date = new Date(body[dateField]).toISOString().split('T')[0];
      }
      if (body[locationField] !== undefined) {
        updates.location = String(body[locationField]).trim();
      }
      if (body.status !== undefined && isAdmin) {
        if (!ITEM_STATUSES.has(body.status)) {
          return sendJson(res, 400, { success: false, message: 'Invalid status value.' });
        }
        updates.status = body.status;
      }
      if (body.imageData) {
        updates.imageUrl = await store.uploadItemImage({
          imageData: body.imageData,
          imageMimeType: body.imageMimeType,
          folder: type,
        });
      }

      const { row: updated, reporter } = await store.updateItem(type, itemId, updates);
      await recomputeMatches(store, updated, type, user.id);

      return sendJson(res, 200, {
        success: true,
        message: 'Item report updated successfully.',
        data: { item: mapItem(updated, reporter) },
      });
    }

    if (req.method === 'DELETE' && itemId) {
      const user = await authenticateRequest(req, store);
      const { row: existing } = await store.findItemById(type, itemId);
      if (!existing) {
        return sendJson(res, 404, {
          success: false,
          message: `${isLost ? 'Lost' : 'Found'} item report not found.`,
        });
      }
      if (existing.reported_by !== user.id && user.role !== 'admin') {
        return sendJson(res, 403, {
          success: false,
          message: 'You do not have permission to delete this report.',
        });
      }

      await store.deleteItem(type, itemId);
      return sendJson(res, 200, {
        success: true,
        message: 'Item report deleted successfully.',
      });
    }

    return sendJson(res, 405, { success: false, message: `Method ${req.method} not allowed.` });
  } catch (err) {
    return handleApiError(res, err);
  }
};
