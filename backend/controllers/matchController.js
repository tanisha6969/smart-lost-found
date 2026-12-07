const LostItem = require('../models/LostItem');
const FoundItem = require('../models/FoundItem');
const MatchResult = require('../models/MatchResult');
const { matchItemWithCandidates, checkAiHealth } = require('../services/aiService');
const { createNotification } = require('../services/notificationService');

async function compareItem(req, res, next) {
  try {
    const { itemId, itemType = 'lost', threshold } = req.body;
    const isLost = itemType === 'lost';
    const SourceModel = isLost ? LostItem : FoundItem;
    const TargetModel = isLost ? FoundItem : LostItem;

    const sourceItem = await SourceModel.findById(itemId).select('+embedding');
    if (!sourceItem) {
      return res.status(404).json({
        success: false,
        message: 'Source item report not found.',
      });
    }

    const candidates = await TargetModel.find({
      status: { $in: ['open', 'matched', 'claimed'] },
    }).select('+embedding');

    const effectiveThreshold =
      typeof threshold === 'number' && threshold >= 0 && threshold <= 1
        ? threshold
        : parseFloat(process.env.AI_MATCH_THRESHOLD || '0.55');

    if (candidates.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No candidate items available for comparison.',
        data: {
          sourceItem: { ...sourceItem.toObject(), embedding: undefined, itemType },
          matches: [],
          aiService: { status: 'ready', model: 'CLIP-ViT-B-32' },
        },
      });
    }

    const aiResponse = await matchItemWithCandidates({
      sourceItem,
      sourceType: itemType,
      candidates,
      threshold: effectiveThreshold,
    });

    // Cache freshly computed embeddings back to MongoDB
    if (aiResponse.sourceEmbedding?.length && !sourceItem.embedding?.length) {
      await SourceModel.findByIdAndUpdate(sourceItem._id, {
        embedding: aiResponse.sourceEmbedding,
      });
    }

    if (Array.isArray(aiResponse.candidateEmbeddings)) {
      await Promise.all(
        aiResponse.candidateEmbeddings
          .filter((ce) => ce.id && Array.isArray(ce.embedding) && ce.embedding.length)
          .map((ce) => TargetModel.findByIdAndUpdate(ce.id, { embedding: ce.embedding }))
      );
    }

    const candidateMap = new Map(candidates.map((c) => [String(c._id), c]));
    const formattedMatches = [];

    for (const m of aiResponse.matches || []) {
      const matchedCandidate = candidateMap.get(String(m.candidateId));
      if (!matchedCandidate) continue;

      const lostId = isLost ? sourceItem._id : matchedCandidate._id;
      const foundId = isLost ? matchedCandidate._id : sourceItem._id;

      await MatchResult.findOneAndUpdate(
        { lostItem: lostId, foundItem: foundId },
        {
          lostItem: lostId,
          foundItem: foundId,
          imageSimilarity: m.imageSimilarity,
          metadataScore: m.metadataScore,
          combinedScore: m.combinedScore,
          modelName: aiResponse.model || 'CLIP-ViT-B-32',
          triggeredBy: req.user._id,
        },
        { upsert: true, new: true }
      );

      formattedMatches.push({
        matchedItemType: isLost ? 'found' : 'lost',
        matchedItem: { ...matchedCandidate.toObject(), embedding: undefined },
        imageSimilarity: m.imageSimilarity,
        metadataScore: m.metadataScore,
        combinedScore: m.combinedScore,
        modelName: aiResponse.model || 'CLIP-ViT-B-32',
      });
    }

    if (formattedMatches.length > 0 && sourceItem.status === 'open') {
      await SourceModel.findByIdAndUpdate(sourceItem._id, { status: 'matched' });
      await createNotification({
        userId: sourceItem.reportedBy,
        title: 'Potential AI Match Found',
        message: `AI matching found ${formattedMatches.length} potential match(es) for "${sourceItem.itemName}". Review the suggestions and submit a claim if applicable.`,
        type: 'match',
        relatedId: sourceItem._id,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Found ${formattedMatches.length} potential match(es).`,
      data: {
        sourceItem: { ...sourceItem.toObject(), embedding: undefined, itemType },
        matches: formattedMatches,
        aiService: {
          status: 'online',
          model: aiResponse.model || 'CLIP-ViT-B-32',
          threshold: effectiveThreshold,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function listMatches(req, res, next) {
  try {
    let filter = {};
    if (req.user.role !== 'admin') {
      const [myLost, myFound] = await Promise.all([
        LostItem.find({ reportedBy: req.user._id }).select('_id'),
        FoundItem.find({ reportedBy: req.user._id }).select('_id'),
      ]);
      const myLostIds = myLost.map((i) => i._id);
      const myFoundIds = myFound.map((i) => i._id);
      filter = {
        $or: [{ lostItem: { $in: myLostIds } }, { foundItem: { $in: myFoundIds } }],
      };
    }

    const records = await MatchResult.find(filter)
      .populate('lostItem')
      .populate('foundItem')
      .sort({ combinedScore: -1, updatedAt: -1 })
      .limit(50);

    const matches = records
      .filter((r) => r.lostItem && r.foundItem)
      .map((r) => ({
        _id: r._id,
        matchedItemType: 'found',
        matchedItem: r.foundItem,
        lostItem: r.lostItem,
        foundItem: r.foundItem,
        imageSimilarity: r.imageSimilarity,
        metadataScore: r.metadataScore,
        combinedScore: r.combinedScore,
        modelName: r.modelName,
        updatedAt: r.updatedAt,
      }));

    let aiHealth = { status: 'unknown' };
    try {
      aiHealth = await checkAiHealth();
    } catch {
      aiHealth = { status: 'offline' };
    }

    return res.status(200).json({
      success: true,
      data: {
        matches,
        aiService: aiHealth,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getMatchesForItem(req, res, next) {
  try {
    const { id } = req.params;
    const itemType = req.query.itemType === 'found' ? 'found' : 'lost';

    const sourceItem =
      itemType === 'lost' ? await LostItem.findById(id) : await FoundItem.findById(id);

    if (!sourceItem) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.',
      });
    }

    const queryField = itemType === 'lost' ? { lostItem: id } : { foundItem: id };
    const records = await MatchResult.find(queryField)
      .populate('lostItem')
      .populate('foundItem')
      .sort({ combinedScore: -1 });

    const matches = records
      .filter((r) => r.lostItem && r.foundItem)
      .map((r) => ({
        _id: r._id,
        matchedItemType: itemType === 'lost' ? 'found' : 'lost',
        matchedItem: itemType === 'lost' ? r.foundItem : r.lostItem,
        imageSimilarity: r.imageSimilarity,
        metadataScore: r.metadataScore,
        combinedScore: r.combinedScore,
        modelName: r.modelName,
        updatedAt: r.updatedAt,
      }));

    let aiHealth = { status: 'unknown' };
    try {
      aiHealth = await checkAiHealth();
    } catch {
      aiHealth = { status: 'offline' };
    }

    return res.status(200).json({
      success: true,
      data: {
        sourceItem: { ...sourceItem.toObject(), itemType },
        matches,
        aiService: aiHealth,
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  compareItem,
  listMatches,
  getMatchesForItem,
};
