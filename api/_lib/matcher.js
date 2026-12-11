const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'with', 'near', 'at', 'in', 'on', 'of',
  'to', 'for', 'is', 'was', 'it', 'this', 'that', 'my', 'lost', 'found',
  'item', 'by', 'from', 'beside', 'around', 'inside', 'outside', 'very',
]);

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
  const out = new Set();
  for (let i = 0; i < clean.length - 1; i += 1) {
    out.add(clean.slice(i, i + 2));
  }
  return out;
}

function jaccardSets(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const val of setA) {
    if (setB.has(val)) intersection += 1;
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

/**
 * Deterministic weighted matching engine (rule-based text & metadata similarity).
 * Does NOT use a trained neural network or CLIP vision model.
 * Weights: 35% item name + 25% exact category + 25% description keywords + 15% location.
 */
function computeItemMatchScore(sourceRow, candidateRow) {
  const nameScore = textSimilarity(sourceRow.item_name, candidateRow.item_name);
  const categoryScore =
    String(sourceRow.category || '').trim().toLowerCase() ===
    String(candidateRow.category || '').trim().toLowerCase()
      ? 1
      : 0;
  const descriptionScore = jaccardSets(
    new Set(tokenize(sourceRow.description)),
    new Set(tokenize(candidateRow.description))
  );
  const srcLoc = sourceRow.lost_location || sourceRow.found_location || '';
  const candLoc = candidateRow.lost_location || candidateRow.found_location || '';
  const locationScore = textSimilarity(srcLoc, candLoc);

  const combinedScore = Number(
    (0.35 * nameScore + 0.25 * categoryScore + 0.25 * descriptionScore + 0.15 * locationScore).toFixed(4)
  );
  const metadataScore = Number(
    (0.5 * categoryScore + 0.25 * locationScore + 0.25 * descriptionScore).toFixed(4)
  );

  return {
    nameScore: Number(nameScore.toFixed(4)),
    categoryScore,
    descriptionScore: Number(descriptionScore.toFixed(4)),
    locationScore: Number(locationScore.toFixed(4)),
    imageSimilarity: Number(nameScore.toFixed(4)),
    metadataScore,
    combinedScore,
    algorithmVersion: 'Weighted-Metadata-Text-v1',
  };
}

module.exports = {
  computeItemMatchScore,
};
