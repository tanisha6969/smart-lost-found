const User = require('../models/User');
const LostItem = require('../models/LostItem');
const FoundItem = require('../models/FoundItem');
const Claim = require('../models/Claim');
const MatchResult = require('../models/MatchResult');
const { hydrateClaim } = require('./claimController');

async function getDashboardStats(_req, res, next) {
  try {
    const [
      usersCount,
      lostCount,
      foundCount,
      pendingClaimsCount,
      returnedLostCount,
      returnedFoundCount,
      flaggedLostCount,
      flaggedFoundCount,
      aiMatchesCount,
      lostByCat,
      foundByCat,
    ] = await Promise.all([
      User.countDocuments(),
      LostItem.countDocuments(),
      FoundItem.countDocuments(),
      Claim.countDocuments({ status: 'pending' }),
      LostItem.countDocuments({ status: 'returned' }),
      FoundItem.countDocuments({ status: 'returned' }),
      LostItem.countDocuments({ status: 'flagged' }),
      FoundItem.countDocuments({ status: 'flagged' }),
      MatchResult.countDocuments(),
      LostItem.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
      FoundItem.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    ]);

    const categoryMap = new Map();
    for (const row of [...lostByCat, ...foundByCat]) {
      categoryMap.set(row._id, (categoryMap.get(row._id) || 0) + row.count);
    }
    const categoryBreakdown = Array.from(categoryMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    return res.status(200).json({
      success: true,
      data: {
        totals: {
          users: usersCount,
          lostItems: lostCount,
          foundItems: foundCount,
          pendingClaims: pendingClaimsCount,
          returnedItems: returnedLostCount + returnedFoundCount,
          flaggedItems: flaggedLostCount + flaggedFoundCount,
          aiMatches: aiMatchesCount,
        },
        categoryBreakdown,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAllUsers(_req, res, next) {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      data: { users },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateUserAccount(req, res, next) {
  try {
    const { id } = req.params;
    if (id === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot modify your own role or active status from this endpoint.',
      });
    }

    const updates = {};
    if (typeof req.body.isActive === 'boolean') updates.isActive = req.body.isActive;
    if (req.body.role === 'user' || req.body.role === 'admin') updates.role = req.body.role;

    const user = await User.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'User account updated.',
      data: { user },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAllItems(_req, res, next) {
  try {
    const [lost, found] = await Promise.all([
      LostItem.find().populate('reportedBy', 'fullName email').sort({ createdAt: -1 }),
      FoundItem.find().populate('reportedBy', 'fullName email').sort({ createdAt: -1 }),
    ]);

    const items = [
      ...lost.map((i) => ({ ...i.toObject(), itemType: 'lost' })),
      ...found.map((i) => ({ ...i.toObject(), itemType: 'found' })),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return res.status(200).json({
      success: true,
      data: { items },
    });
  } catch (err) {
    return next(err);
  }
}

async function getAllClaims(_req, res, next) {
  try {
    const claims = await Claim.find()
      .populate('lostItem')
      .populate('foundItem')
      .populate('claimant', 'fullName email')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: { claims: claims.map(hydrateClaim) },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboardStats,
  getAllUsers,
  updateUserAccount,
  getAllItems,
  getAllClaims,
};
