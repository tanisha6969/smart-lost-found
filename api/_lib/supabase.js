const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');

let injectedStore = null;

function setTestStore(storeInstance) {
  injectedStore = storeInstance;
}

function getBucketName() {
  return process.env.SUPABASE_STORAGE_BUCKET || 'item-images';
}

function createSupabaseStore(client) {
  const bucket = getBucketName();

  async function uploadItemImage({ imageData, imageMimeType = 'image/jpeg', folder = 'items' }) {
    if (!imageData) return '';

    let mimeType = imageMimeType;
    let base64Body = imageData;
    if (String(imageData).startsWith('data:')) {
      const match = String(imageData).match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
      if (!match) {
        throw Object.assign(
          new Error('Invalid image format. Only JPG, PNG, and WEBP images are allowed.'),
          { statusCode: 400 }
        );
      }
      mimeType = match[1].toLowerCase();
      base64Body = match[2];
    }

    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!allowedMimes.has(mimeType)) {
      throw Object.assign(
        new Error('Invalid image format. Only JPG, PNG, and WEBP images are allowed.'),
        { statusCode: 400 }
      );
    }

    const buffer = Buffer.from(base64Body, 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      throw Object.assign(new Error('Image size exceeds the 5 MB limit.'), { statusCode: 400 });
    }

    const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
    const filePath = `${folder}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

    const { error } = await client.storage.from(bucket).upload(filePath, buffer, {
      contentType: mimeType,
      upsert: false,
    });
    if (error) {
      throw Object.assign(new Error(`Image storage upload failed: ${error.message}`), {
        statusCode: 500,
      });
    }

    const { data: pub } = client.storage.from(bucket).getPublicUrl(filePath);
    return pub?.publicUrl || filePath;
  }

  async function getUsersMap(userIds) {
    const unique = [...new Set((userIds || []).filter(Boolean))];
    if (!unique.length) return new Map();
    const { data, error } = await client
      .from('users')
      .select('id, full_name, email, department, role, phone, is_active, created_at, updated_at')
      .in('id', unique);
    if (error) throw error;
    return new Map((data || []).map((u) => [u.id, u]));
  }

  return {
    isConfigured: true,
    uploadItemImage,

    // Users
    async findUserByEmail(email) {
      const { data, error } = await client
        .from('users')
        .select('*')
        .eq('email', String(email).toLowerCase().trim())
        .maybeSingle();
      if (error) throw error;
      return data;
    },

    async findUserById(id) {
      const { data, error } = await client.from('users').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async createUser({ fullName, email, passwordHash, role = 'user', phone = '', department = '' }) {
      const { data, error } = await client
        .from('users')
        .insert({
          full_name: fullName,
          email: String(email).toLowerCase().trim(),
          password_hash: passwordHash,
          role,
          phone,
          department,
          is_active: true,
        })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },

    async updateUser(id, updates) {
      const dbUpdates = { updated_at: new Date().toISOString() };
      if (updates.fullName !== undefined) dbUpdates.full_name = updates.fullName;
      if (updates.phone !== undefined) dbUpdates.phone = updates.phone;
      if (updates.department !== undefined) dbUpdates.department = updates.department;
      if (updates.isActive !== undefined) dbUpdates.is_active = updates.isActive;
      if (updates.role !== undefined) dbUpdates.role = updates.role;

      const { data, error } = await client
        .from('users')
        .update(dbUpdates)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data;
    },

    async listUsers() {
      const { data, error } = await client
        .from('users')
        .select('id, full_name, email, role, phone, department, is_active, created_at, updated_at')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },

    // Lost & Found Items
    async listItems(type, filters = {}) {
      const table = type === 'lost' ? 'lost_items' : 'found_items';
      const dateCol = type === 'lost' ? 'lost_date' : 'found_date';
      const locCol = type === 'lost' ? 'lost_location' : 'found_location';

      let query = client.from(table).select('*').order('created_at', { ascending: false });
      if (filters.reportedBy) query = query.eq('reported_by', filters.reportedBy);
      if (filters.category) query = query.eq('category', filters.category);
      if (filters.status) query = query.eq('status', filters.status);
      if (filters.statuses) query = query.in('status', filters.statuses);
      if (filters.location) query = query.ilike(locCol, `%${filters.location.trim()}%`);
      if (filters.dateFrom) query = query.gte(dateCol, filters.dateFrom);
      if (filters.dateTo) query = query.lte(dateCol, filters.dateTo);
      if (filters.search) {
        const q = filters.search.trim();
        query = query.or(`item_name.ilike.%${q}%,description.ilike.%${q}%,category.ilike.%${q}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      const rows = data || [];
      const usersMap = await getUsersMap(rows.map((r) => r.reported_by));
      return { rows, usersMap };
    },

    async findItemById(type, id) {
      const table = type === 'lost' ? 'lost_items' : 'found_items';
      const { data, error } = await client.from(table).select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      if (!data) return { row: null, reporter: null };
      const reporter = await this.findUserById(data.reported_by);
      return { row: data, reporter };
    },

    async createItem(type, payload) {
      const table = type === 'lost' ? 'lost_items' : 'found_items';
      const dateCol = type === 'lost' ? 'lost_date' : 'found_date';
      const locCol = type === 'lost' ? 'lost_location' : 'found_location';

      const { data, error } = await client
        .from(table)
        .insert({
          item_name: payload.itemName,
          category: payload.category,
          description: payload.description,
          [dateCol]: payload.date,
          [locCol]: payload.location,
          image_url: payload.imageUrl || '',
          status: payload.status || 'open',
          reported_by: payload.reportedBy,
        })
        .select('*')
        .single();
      if (error) throw error;
      const reporter = await this.findUserById(data.reported_by);
      return { row: data, reporter };
    },

    async updateItem(type, id, updates) {
      const table = type === 'lost' ? 'lost_items' : 'found_items';
      const dateCol = type === 'lost' ? 'lost_date' : 'found_date';
      const locCol = type === 'lost' ? 'lost_location' : 'found_location';

      const dbUpdates = { updated_at: new Date().toISOString() };
      if (updates.itemName !== undefined) dbUpdates.item_name = updates.itemName;
      if (updates.category !== undefined) dbUpdates.category = updates.category;
      if (updates.description !== undefined) dbUpdates.description = updates.description;
      if (updates.date !== undefined) dbUpdates[dateCol] = updates.date;
      if (updates.location !== undefined) dbUpdates[locCol] = updates.location;
      if (updates.imageUrl !== undefined) dbUpdates.image_url = updates.imageUrl;
      if (updates.status !== undefined) dbUpdates.status = updates.status;

      const { data, error } = await client
        .from(table)
        .update(dbUpdates)
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      if (!data) return { row: null, reporter: null };
      const reporter = await this.findUserById(data.reported_by);
      return { row: data, reporter };
    },

    async deleteItem(type, id) {
      const table = type === 'lost' ? 'lost_items' : 'found_items';
      const { error } = await client.from(table).delete().eq('id', id);
      if (error) throw error;
      return true;
    },

    // Matches
    async upsertMatchResult(record) {
      const { data, error } = await client
        .from('match_results')
        .upsert(
          {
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
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'lost_item_id,found_item_id' }
        )
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },

    async listMatches({ itemId = null, itemType = null, userId = null, isAdmin = false } = {}) {
      let query = client
        .from('match_results')
        .select('*')
        .order('combined_score', { ascending: false })
        .limit(50);

      if (itemId && itemType) {
        query = query.eq(itemType === 'lost' ? 'lost_item_id' : 'found_item_id', itemId);
      }

      const { data: matchRows, error } = await query;
      if (error) throw error;
      const rows = matchRows || [];
      if (!rows.length) return [];

      const lostIds = [...new Set(rows.map((r) => r.lost_item_id))];
      const foundIds = [...new Set(rows.map((r) => r.found_item_id))];

      const [{ data: lostRows }, { data: foundRows }] = await Promise.all([
        client.from('lost_items').select('*').in('id', lostIds),
        client.from('found_items').select('*').in('id', foundIds),
      ]);

      const lostMap = new Map((lostRows || []).map((r) => [r.id, r]));
      const foundMap = new Map((foundRows || []).map((r) => [r.id, r]));

      return rows
        .map((m) => ({
          match: m,
          lost: lostMap.get(m.lost_item_id) || null,
          found: foundMap.get(m.found_item_id) || null,
        }))
        .filter(({ lost, found }) => {
          if (!lost || !found) return false;
          if (itemId || isAdmin || !userId) return true;
          return lost.reported_by === userId || found.reported_by === userId;
        });
    },

    // Claims
    async createClaim({ itemType, lostItemId, foundItemId, claimantId, proofOfOwnership, contactInfo }) {
      const { data, error } = await client
        .from('claims')
        .insert({
          item_type: itemType,
          lost_item_id: lostItemId,
          found_item_id: foundItemId,
          claimant_id: claimantId,
          proof_of_ownership: proofOfOwnership,
          contact_info: contactInfo || '',
          status: 'pending',
        })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },

    async findActiveClaim({ claimantId, itemType, itemId }) {
      const col = itemType === 'found' ? 'found_item_id' : 'lost_item_id';
      const { data, error } = await client
        .from('claims')
        .select('*')
        .eq('claimant_id', claimantId)
        .eq('item_type', itemType)
        .eq(col, itemId)
        .in('status', ['pending', 'approved'])
        .maybeSingle();
      if (error) throw error;
      return data;
    },

    async findClaimById(id) {
      const { data, error } = await client.from('claims').select('*').eq('id', id).maybeSingle();
      if (error) throw error;
      return data;
    },

    async updateClaim(id, updates) {
      const { data, error } = await client
        .from('claims')
        .update({
          status: updates.status,
          admin_remarks: updates.adminRemarks || '',
          reviewed_by: updates.reviewedBy,
          reviewed_at: updates.reviewedAt || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data;
    },

    async listClaims({ claimantId = null } = {}) {
      let query = client.from('claims').select('*').order('created_at', { ascending: false });
      if (claimantId) query = query.eq('claimant_id', claimantId);
      const { data, error } = await query;
      if (error) throw error;
      const rows = data || [];
      if (!rows.length) return [];

      const lostIds = [...new Set(rows.map((r) => r.lost_item_id).filter(Boolean))];
      const foundIds = [...new Set(rows.map((r) => r.found_item_id).filter(Boolean))];
      const userIds = [...new Set(rows.map((r) => r.claimant_id).filter(Boolean))];

      const [lostRes, foundRes, usersMap] = await Promise.all([
        lostIds.length ? client.from('lost_items').select('*').in('id', lostIds) : { data: [] },
        foundIds.length ? client.from('found_items').select('*').in('id', foundIds) : { data: [] },
        getUsersMap(userIds),
      ]);

      const lostMap = new Map((lostRes.data || []).map((r) => [r.id, r]));
      const foundMap = new Map((foundRes.data || []).map((r) => [r.id, r]));

      return rows.map((row) => ({
        claim: row,
        lostRow: row.lost_item_id ? lostMap.get(row.lost_item_id) || null : null,
        foundRow: row.found_item_id ? foundMap.get(row.found_item_id) || null : null,
        claimantRow: usersMap.get(row.claimant_id) || null,
      }));
    },

    // Notifications
    async createNotification({ userId, title, message, type = 'system', relatedId = null }) {
      const { data, error } = await client
        .from('notifications')
        .insert({
          user_id: userId,
          title,
          message,
          type,
          related_id: relatedId,
          is_read: false,
        })
        .select('*')
        .single();
      if (error) throw error;
      return data;
    },

    async listNotifications(userId) {
      const { data, error } = await client
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw error;
      return data || [];
    },

    async markNotificationRead(id, userId) {
      const { data, error } = await client
        .from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('user_id', userId)
        .select('*')
        .maybeSingle();
      if (error) throw error;
      return data;
    },

    // Public & Admin Aggregations
    async getPublicStats() {
      const [lostAll, foundAll, retLost, retFound] = await Promise.all([
        client.from('lost_items').select('id', { count: 'exact', head: true }),
        client.from('found_items').select('id', { count: 'exact', head: true }),
        client.from('lost_items').select('id', { count: 'exact', head: true }).eq('status', 'returned'),
        client.from('found_items').select('id', { count: 'exact', head: true }).eq('status', 'returned'),
      ]);

      return {
        totalLostItems: lostAll.count || 0,
        totalFoundItems: foundAll.count || 0,
        returnedItems: (retLost.count || 0) + (retFound.count || 0),
      };
    },

    async getAdminDashboard() {
      const [usersRes, lostRes, foundRes, pendingClaimsRes, matchesRes] = await Promise.all([
        client.from('users').select('id', { count: 'exact', head: true }),
        client.from('lost_items').select('category, status'),
        client.from('found_items').select('category, status'),
        client.from('claims').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
        client.from('match_results').select('id', { count: 'exact', head: true }),
      ]);

      const lostRows = lostRes.data || [];
      const foundRows = foundRes.data || [];
      const allItems = [...lostRows, ...foundRows];

      const catMap = new Map();
      for (const item of allItems) {
        catMap.set(item.category, (catMap.get(item.category) || 0) + 1);
      }

      return {
        totals: {
          users: usersRes.count || 0,
          lostItems: lostRows.length,
          foundItems: foundRows.length,
          pendingClaims: pendingClaimsRes.count || 0,
          returnedItems: allItems.filter((i) => i.status === 'returned').length,
          flaggedItems: allItems.filter((i) => i.status === 'flagged').length,
          aiMatches: matchesRes.count || 0,
        },
        categoryBreakdown: Array.from(catMap.entries())
          .map(([category, count]) => ({ category, count }))
          .sort((a, b) => b.count - a.count),
      };
    },
  };
}

function getStore() {
  if (injectedStore) {
    return injectedStore;
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) {
    throw Object.assign(
      new Error(
        'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment variables.'
      ),
      { statusCode: 503 }
    );
  }

  const client = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return createSupabaseStore(client);
}

module.exports = {
  getStore,
  setTestStore,
  createSupabaseStore,
};
