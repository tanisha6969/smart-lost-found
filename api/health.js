const { handlePreflight, sendJson, getNormalizedRoute, handleApiError } = require('./_lib/http');
const { getStore } = require('./_lib/supabase');

module.exports = async function handler(req, res) {
  if (handlePreflight(req, res)) return;

  try {
    const route = getNormalizedRoute(req);

    if (req.method === 'GET' && (route === '/health' || route === '/')) {
      const configured = Boolean(
        process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
      );
      return sendJson(res, 200, {
        success: true,
        service: 'Smart Lost and Found Vercel Serverless API',
        database: configured ? 'supabase-configured' : 'supabase-not-configured',
        timestamp: new Date().toISOString(),
      });
    }

    if (req.method === 'GET' && route === '/stats/public') {
      const store = getStore();
      const stats = await store.getPublicStats();
      return sendJson(res, 200, {
        success: true,
        data: stats,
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
