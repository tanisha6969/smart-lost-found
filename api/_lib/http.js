function setCorsHeaders(req, res) {
  const allowedOrigin = process.env.CLIENT_URL || '*';
  const reqOrigin = req.headers?.origin;
  res.setHeader('Access-Control-Allow-Origin', reqOrigin && allowedOrigin === '*' ? '*' : allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function handlePreflight(req, res) {
  setCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return true;
  }
  return false;
}

async function parseJsonBody(req) {
  if (Buffer.isBuffer(req.body)) {
    const str = req.body.toString('utf8').trim();
    return str ? JSON.parse(str) : {};
  }
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    return req.body ? JSON.parse(req.body) : {};
  }

  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 5 * 1024 * 1024) {
        reject(Object.assign(new Error('Request payload exceeds 5 MB limit.'), { statusCode: 413 }));
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        return resolve(JSON.parse(raw));
      } catch {
        return reject(Object.assign(new Error('Invalid JSON request body.'), { statusCode: 400 }));
      }
    });
    req.on('error', (err) => reject(err));
  });
}

function getParsedUrl(req) {
  const rawUrl = req.url || '/';
  return new URL(rawUrl, 'http://localhost');
}

function getNormalizedRoute(req) {
  const parsed = getParsedUrl(req);
  const queryRoute = req.query?.__route;
  const rewritten = Array.isArray(queryRoute)
    ? queryRoute.join('/')
    : queryRoute || parsed.searchParams.get('__route');
  if (rewritten) {
    return `/${String(rewritten).replace(/^\/+/, '').replace(/\/+$/, '')}`;
  }
  const path = parsed.pathname.replace(/^\/api(?=\/|$)/, '').replace(/\/+$/, '');
  return path || '/';
}

function isValidUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    String(value || '')
  );
}

function handleApiError(res, err) {
  const statusCode = err?.statusCode || 500;
  return sendJson(res, statusCode, {
    success: false,
    message: err?.message || 'Internal server error',
  });
}

module.exports = {
  setCorsHeaders,
  sendJson,
  handlePreflight,
  parseJsonBody,
  getParsedUrl,
  getNormalizedRoute,
  isValidUuid,
  handleApiError,
};
