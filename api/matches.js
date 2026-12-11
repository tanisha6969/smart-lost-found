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
const { authenticateRequest } = require('./_lib/auth');
const { mapLostItem, mapFoundItem } = require('./_lib/mappers');
const { computeItemMatchScore } = require('./_lib/matcher');

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  try {
    const route = getNormalizedRoute(req);
    const store = getStore();
    const user = await authenticateRequest(req, store);
    const parsedUrl = getParsedUrl(req);

    // POST /api/matches/compare
    if (req.method === 'POST' && route === '/matches/compare') {
      const body = await parseJsonBody(req);
      const itemId = String(body.itemId || '').trim();
      const itemType = body.itemType === 'found' ? 'found' : 'lost';
      const threshold =
        typeof body.threshold === 'number' && body.threshold >= 0 && body.threshold <= 1
          ? body.threshold
          : Number(process.env.MATCH_THRESHOLD || '0.40');

      if (!isValidUuid(itemId)) {
        return sendJson(res, 400, { success: false, message: 'Valid itemId UUID is required.' });
      }

      const isLost = itemType === 'lost';
      const { row: sourceRow, reporter: sourceReporter } = await store.findItemById(itemType, itemId);
      if (!sourceRow) {
        return sendJson(res, 404, { success: false, message: 'Source item report not found.' });
      }

      const oppositeType = isLost ? 'found' : 'lost';
      const { rows: candidates, usersMap } = await store.listItems(oppositeType, {
        statuses: ['open', 'matched', 'claimed'],
      });

      const matches = [];
      for (const cand of candidates) {
        const scores = computeItemMatchScore(sourceRow, cand);
        if (scores.combinedScore >= threshold) {
          const lostItemId = isLost ? sourceRow.id : cand.id;
          const foundItemId = isLost ? cand.id : sourceRow.id;
          const saved = await store.upsertMatchResult({
            lostItemId,
            foundItemId,
            ...scores,
            triggeredBy: user.id,
          });

          const candReporter = usersMap.get(cand.reported_by) || null;
          matches.push({
            _id: saved.id,
            matchedItemType: oppositeType,
            matchedItem: isLost ? mapFoundItem(cand, candReporter) : mapLostItem(cand, candReporter),
            matchStatus: 'Match Found',
            ...scores,
            modelName: scores.algorithmVersion,
          });
        }
      }

      matches.sort((a, b) => b.combinedScore - a.combinedScore);

      if (matches.length > 0 && sourceRow.status === 'open') {
        await store.updateItem(itemType, sourceRow.id, { status: 'matched' });
        sourceRow.status = 'matched';
        await store.createNotification({
          userId: sourceRow.reported_by,
          title: 'Potential Match Found',
          message: `Found ${matches.length} potential match(es) for "${sourceRow.item_name}".`,
          type: 'match',
          relatedId: sourceRow.id,
        });
      }

      const mappedSource = isLost
        ? mapLostItem(sourceRow, sourceReporter)
        : mapFoundItem(sourceRow, sourceReporter);

      return sendJson(res, 200, {
        success: true,
        message: `Found ${matches.length} potential match(es).`,
        data: {
          sourceItem: { ...mappedSource, itemType },
          matches,
          aiService: {
            status: 'online',
            model: 'Weighted-Metadata-Text-v1',
            threshold,
          },
        },
      });
    }

    // GET /api/matches
    if (req.method === 'GET' && route === '/matches') {
      const pairs = await store.listMatches({
        userId: user.id,
        isAdmin: user.role === 'admin',
      });

      const matches = pairs.map(({ match, lost, found }) => ({
        _id: match.id,
        matchedItemType: 'found',
        matchedItem: mapFoundItem(found),
        lostItem: mapLostItem(lost),
        foundItem: mapFoundItem(found),
        imageSimilarity: Number(match.name_score),
        metadataScore: Number(
          (0.5 * Number(match.category_score) +
            0.25 * Number(match.location_score) +
            0.25 * Number(match.description_score)).toFixed(4)
        ),
        combinedScore: Number(match.combined_score),
        matchStatus: match.match_status || 'Match Found',
        modelName: match.algorithm_version || 'Weighted-Metadata-Text-v1',
        updatedAt: match.updated_at,
      }));

      return sendJson(res, 200, {
        success: true,
        data: {
          matches,
          aiService: { status: 'online', model: 'Weighted-Metadata-Text-v1' },
        },
      });
    }

    // GET /api/matches/:id
    const singleMatch = route.match(/^\/matches\/([^/]+)$/);
    if (req.method === 'GET' && singleMatch) {
      const id = singleMatch[1];
      if (!isValidUuid(id)) {
        return sendJson(res, 400, { success: false, message: 'Invalid item identifier format.' });
      }

      const itemType = parsedUrl.searchParams.get('itemType') === 'found' ? 'found' : 'lost';
      const isLost = itemType === 'lost';
      const { row: sourceRow, reporter: sourceReporter } = await store.findItemById(itemType, id);
      if (!sourceRow) {
        return sendJson(res, 404, { success: false, message: 'Item not found.' });
      }

      const pairs = await store.listMatches({ itemId: id, itemType });
      const matches = pairs.map(({ match, lost, found }) => ({
        _id: match.id,
        matchedItemType: isLost ? 'found' : 'lost',
        matchedItem: isLost ? mapFoundItem(found) : mapLostItem(lost),
        imageSimilarity: Number(match.name_score),
        metadataScore: Number(
          (0.5 * Number(match.category_score) +
            0.25 * Number(match.location_score) +
            0.25 * Number(match.description_score)).toFixed(4)
        ),
        combinedScore: Number(match.combined_score),
        matchStatus: match.match_status || 'Match Found',
        modelName: match.algorithm_version || 'Weighted-Metadata-Text-v1',
        updatedAt: match.updated_at,
      }));

      const mappedSource = isLost
        ? mapLostItem(sourceRow, sourceReporter)
        : mapFoundItem(sourceRow, sourceReporter);

      return sendJson(res, 200, {
        success: true,
        data: {
          sourceItem: { ...mappedSource, itemType },
          matches,
          aiService: { status: 'online', model: 'Weighted-Metadata-Text-v1' },
        },
      });
    }

    return sendJson(res, 404, { success: false, message: `Route not found: ${req.method} ${route}` });
  } catch (err) {
    return handleApiError(res, err);
  }
};
