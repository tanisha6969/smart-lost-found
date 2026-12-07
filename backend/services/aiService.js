const fs = require('fs/promises');
const path = require('path');
const axios = require('axios');

function getAiServiceUrl() {
  return (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');
}

function getAiAxiosOptions(timeout) {
  const baseUrl = getAiServiceUrl();
  const isLocal = baseUrl.includes('127.0.0.1') || baseUrl.includes('localhost');
  return isLocal ? { timeout, proxy: false } : { timeout };
}

async function readImageAsBase64(imageUrl) {
  if (!imageUrl) return null;
  const cleanRel = imageUrl.replace(/^\/+/, '');
  const fullPath = path.join(__dirname, '..', cleanRel);
  const buffer = await fs.readFile(fullPath);
  return buffer.toString('base64');
}

async function checkAiHealth() {
  const url = `${getAiServiceUrl()}/health`;
  const response = await axios.get(url, getAiAxiosOptions(4000));
  return response.data;
}

async function generateImageEmbedding(imageUrl) {
  const imageBase64 = await readImageAsBase64(imageUrl);
  if (!imageBase64) return null;

  const url = `${getAiServiceUrl()}/embed`;
  const response = await axios.post(
    url,
    { imageBase64 },
    getAiAxiosOptions(30000)
  );
  return response.data;
}

async function matchItemWithCandidates({ sourceItem, sourceType, candidates, threshold }) {
  const sourceBase64 = sourceItem.embedding?.length
    ? null
    : await readImageAsBase64(sourceItem.imageUrl);

  const candidatePayloads = await Promise.all(
    candidates.map(async (cand) => {
      let imageBase64 = null;
      if (!cand.embedding?.length) {
        try {
          imageBase64 = await readImageAsBase64(cand.imageUrl);
        } catch {
          imageBase64 = null;
        }
      }
      return {
        id: String(cand._id),
        itemName: cand.itemName,
        category: cand.category,
        description: cand.description,
        location: cand.lostLocation || cand.foundLocation || '',
        embedding: cand.embedding?.length ? cand.embedding : null,
        imageBase64,
      };
    })
  );

  const payload = {
    source: {
      id: String(sourceItem._id),
      itemType: sourceType,
      itemName: sourceItem.itemName,
      category: sourceItem.category,
      description: sourceItem.description,
      location: sourceItem.lostLocation || sourceItem.foundLocation || '',
      embedding: sourceItem.embedding?.length ? sourceItem.embedding : null,
      imageBase64: sourceBase64,
    },
    candidates: candidatePayloads.filter((c) => c.embedding || c.imageBase64),
    threshold,
  };

  const url = `${getAiServiceUrl()}/match`;
  try {
    const response = await axios.post(url, payload, getAiAxiosOptions(60000));
    return response.data;
  } catch (err) {
    const hasFastApiDetail = Boolean(err.response?.data?.detail);
    const aiErr = new Error(
      err.response?.data?.detail ||
        'AI image matching service is unavailable. Ensure the Python FastAPI CLIP service is running.'
    );
    aiErr.statusCode =
      hasFastApiDetail && err.response?.status && err.response.status < 500
        ? err.response.status
        : 503;
    aiErr.isAiUnavailable = !hasFastApiDetail;
    throw aiErr;
  }
}

module.exports = {
  getAiServiceUrl,
  checkAiHealth,
  generateImageEmbedding,
  matchItemWithCandidates,
};
