function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    phone: row.phone || '',
    department: row.department || '',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapReporter(row) {
  if (!row) return null;
  return {
    _id: row.id,
    fullName: row.full_name,
    email: row.email,
    department: row.department || '',
  };
}

function mapLostItem(row, reporterRow = null) {
  if (!row) return null;
  return {
    _id: row.id,
    itemName: row.item_name,
    category: row.category,
    description: row.description,
    lostDate: row.lost_date,
    lostLocation: row.lost_location,
    imageUrl: row.image_url,
    status: row.status,
    reportedBy: reporterRow ? mapReporter(reporterRow) : row.reported_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapFoundItem(row, reporterRow = null) {
  if (!row) return null;
  return {
    _id: row.id,
    itemName: row.item_name,
    category: row.category,
    description: row.description,
    foundDate: row.found_date,
    foundLocation: row.found_location,
    imageUrl: row.image_url,
    status: row.status,
    reportedBy: reporterRow ? mapReporter(reporterRow) : row.reported_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapClaim(row, { lostRow = null, foundRow = null, claimantRow = null } = {}) {
  if (!row) return null;
  const lostItem = lostRow ? mapLostItem(lostRow) : null;
  const foundItem = foundRow ? mapFoundItem(foundRow) : null;
  return {
    _id: row.id,
    itemType: row.item_type,
    lostItem,
    foundItem,
    item: row.item_type === 'found' ? foundItem : lostItem,
    claimant: claimantRow ? mapUser(claimantRow) : row.claimant_id,
    proofOfOwnership: row.proof_of_ownership,
    contactInfo: row.contact_info || '',
    status: row.status,
    adminRemarks: row.admin_remarks || '',
    reviewedBy: row.reviewed_by || null,
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapNotification(row) {
  if (!row) return null;
  return {
    _id: row.id,
    user: row.user_id,
    title: row.title,
    message: row.message,
    type: row.type,
    relatedId: row.related_id || null,
    isRead: Boolean(row.is_read),
    createdAt: row.created_at,
  };
}

module.exports = {
  mapUser,
  mapReporter,
  mapLostItem,
  mapFoundItem,
  mapClaim,
  mapNotification,
};
