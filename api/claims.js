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
const { mapClaim, mapNotification } = require('./_lib/mappers');

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  try {
    const route = getNormalizedRoute(req);
    const store = getStore();
    const user = await authenticateRequest(req, store);

    // POST /api/claims
    if (req.method === 'POST' && route === '/claims') {
      const body = await parseJsonBody(req);
      const itemId = String(body.itemId || '').trim();
      const itemType = body.itemType === 'lost' ? 'lost' : 'found';
      const proofOfOwnership = String(body.proofOfOwnership || '').trim();
      const contactInfo = String(body.contactInfo || '').trim();

      if (!isValidUuid(itemId)) {
        return sendJson(res, 400, { success: false, message: 'Valid itemId UUID is required.' });
      }
      if (proofOfOwnership.length < 10 || proofOfOwnership.length > 2000) {
        return sendJson(res, 400, {
          success: false,
          message: 'Proof of ownership must be 10-2000 characters.',
        });
      }

      const { row: targetItem } = await store.findItemById(itemType, itemId);
      if (!targetItem) {
        return sendJson(res, 404, { success: false, message: 'Target item report not found.' });
      }
      if (targetItem.reported_by === user.id) {
        return sendJson(res, 400, {
          success: false,
          message: 'You cannot submit a claim on your own report.',
        });
      }
      if (targetItem.status === 'returned') {
        return sendJson(res, 400, {
          success: false,
          message: 'This item has already been marked as returned.',
        });
      }

      const existing = await store.findActiveClaim({
        claimantId: user.id,
        itemType,
        itemId,
      });
      if (existing) {
        return sendJson(res, 409, {
          success: false,
          message: 'You already have an active claim for this item.',
        });
      }

      const isFound = itemType === 'found';
      const created = await store.createClaim({
        itemType,
        lostItemId: isFound ? null : itemId,
        foundItemId: isFound ? itemId : null,
        claimantId: user.id,
        proofOfOwnership,
        contactInfo,
      });

      await store.createNotification({
        userId: targetItem.reported_by,
        title: 'New Ownership Claim Submitted',
        message: `A user submitted a claim for your ${itemType} item "${targetItem.item_name}". An admin will review it shortly.`,
        type: 'claim',
        relatedId: created.id,
      });

      return sendJson(res, 201, {
        success: true,
        message: 'Claim request submitted successfully.',
        data: {
          claim: mapClaim(created, {
            lostRow: isFound ? null : targetItem,
            foundRow: isFound ? targetItem : null,
            claimantRow: user,
          }),
        },
      });
    }

    // GET /api/claims/my
    if (req.method === 'GET' && route === '/claims/my') {
      const list = await store.listClaims({ claimantId: user.id });
      const claims = list.map((entry) => mapClaim(entry.claim, entry));
      return sendJson(res, 200, {
        success: true,
        data: { claims },
      });
    }

    // PUT /api/claims/:id/status (Admin only)
    const claimStatusMatch = route.match(/^\/claims\/([^/]+)\/status$/);
    if (req.method === 'PUT' && claimStatusMatch) {
      requireAdminUser(user);
      const claimId = claimStatusMatch[1];
      if (!isValidUuid(claimId)) {
        return sendJson(res, 400, { success: false, message: 'Invalid claim identifier.' });
      }

      const body = await parseJsonBody(req);
      const status = String(body.status || '').trim();
      const adminRemarks = String(body.adminRemarks || '').trim();
      if (!['approved', 'rejected', 'returned'].includes(status)) {
        return sendJson(res, 400, {
          success: false,
          message: 'Status must be one of: approved, rejected, returned.',
        });
      }

      const existingClaim = await store.findClaimById(claimId);
      if (!existingClaim) {
        return sendJson(res, 404, { success: false, message: 'Claim not found.' });
      }

      const updatedClaim = await store.updateClaim(claimId, {
        status,
        adminRemarks,
        reviewedBy: user.id,
        reviewedAt: new Date().toISOString(),
      });

      const targetType = updatedClaim.item_type;
      const targetItemId = targetType === 'found' ? updatedClaim.found_item_id : updatedClaim.lost_item_id;
      let targetRow = null;
      if (targetItemId) {
        const nextItemStatus =
          status === 'approved' ? 'claimed' : status === 'returned' ? 'returned' : 'open';
        const resItem = await store.updateItem(targetType, targetItemId, { status: nextItemStatus });
        targetRow = resItem.row;
      }

      const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
      await store.createNotification({
        userId: updatedClaim.claimant_id,
        title: `Claim ${statusLabel}`,
        message: `Your claim request has been ${status}.${adminRemarks ? ` Remarks: ${adminRemarks}` : ''}`,
        type: 'claim',
        relatedId: updatedClaim.id,
      });

      const claimantRow = await store.findUserById(updatedClaim.claimant_id);
      return sendJson(res, 200, {
        success: true,
        message: `Claim marked as ${status}.`,
        data: {
          claim: mapClaim(updatedClaim, {
            lostRow: targetType === 'lost' ? targetRow : null,
            foundRow: targetType === 'found' ? targetRow : null,
            claimantRow,
          }),
        },
      });
    }

    // GET /api/notifications
    if (req.method === 'GET' && route === '/notifications') {
      const rows = await store.listNotifications(user.id);
      return sendJson(res, 200, {
        success: true,
        data: { notifications: rows.map(mapNotification) },
      });
    }

    // PUT /api/notifications/:id/read
    const notifReadMatch = route.match(/^\/notifications\/([^/]+)\/read$/);
    if (req.method === 'PUT' && notifReadMatch) {
      const notifId = notifReadMatch[1];
      if (!isValidUuid(notifId)) {
        return sendJson(res, 400, { success: false, message: 'Invalid notification identifier.' });
      }

      const updated = await store.markNotificationRead(notifId, user.id);
      if (!updated) {
        return sendJson(res, 404, { success: false, message: 'Notification not found.' });
      }

      return sendJson(res, 200, {
        success: true,
        message: 'Notification marked as read.',
        data: { notification: mapNotification(updated) },
      });
    }

    return sendJson(res, 404, { success: false, message: `Route not found: ${req.method} ${route}` });
  } catch (err) {
    return handleApiError(res, err);
  }
};
