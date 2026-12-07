const Claim = require('../models/Claim');
const LostItem = require('../models/LostItem');
const FoundItem = require('../models/FoundItem');
const { createNotification } = require('../services/notificationService');

function hydrateClaim(claimDoc) {
  const obj = claimDoc.toObject();
  obj.item = obj.itemType === 'found' ? obj.foundItem : obj.lostItem;
  return obj;
}

async function createClaim(req, res, next) {
  try {
    const { itemId, itemType = 'found', proofOfOwnership, contactInfo = '' } = req.body;
    const isFound = itemType === 'found';
    const Model = isFound ? FoundItem : LostItem;

    const targetItem = await Model.findById(itemId);
    if (!targetItem) {
      return res.status(404).json({
        success: false,
        message: 'Target item report not found.',
      });
    }

    if (targetItem.reportedBy.toString() === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot submit a claim on your own report.',
      });
    }

    if (targetItem.status === 'returned') {
      return res.status(400).json({
        success: false,
        message: 'This item has already been marked as returned.',
      });
    }

    const duplicate = await Claim.findOne({
      claimant: req.user._id,
      itemType,
      ...(isFound ? { foundItem: itemId } : { lostItem: itemId }),
      status: { $in: ['pending', 'approved'] },
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active claim for this item.',
      });
    }

    const claim = await Claim.create({
      itemType,
      lostItem: isFound ? null : itemId,
      foundItem: isFound ? itemId : null,
      claimant: req.user._id,
      proofOfOwnership: proofOfOwnership.trim(),
      contactInfo: contactInfo.trim(),
    });

    await createNotification({
      userId: targetItem.reportedBy,
      title: 'New Ownership Claim Submitted',
      message: `A user submitted a claim for your ${itemType} item "${targetItem.itemName}". An admin will review it shortly.`,
      type: 'claim',
      relatedId: claim._id,
    });

    const populated = await Claim.findById(claim._id)
      .populate('lostItem')
      .populate('foundItem')
      .populate('claimant', 'fullName email');

    return res.status(201).json({
      success: true,
      message: 'Claim request submitted successfully.',
      data: {
        claim: hydrateClaim(populated),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyClaims(req, res, next) {
  try {
    const claims = await Claim.find({ claimant: req.user._id })
      .populate('lostItem')
      .populate('foundItem')
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      data: {
        claims: claims.map(hydrateClaim),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function updateClaimStatus(req, res, next) {
  try {
    const { status, adminRemarks = '' } = req.body;
    const allowedStatuses = ['approved', 'rejected', 'returned'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be one of: approved, rejected, returned.',
      });
    }

    const claim = await Claim.findById(req.params.id);
    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Claim not found.',
      });
    }

    claim.status = status;
    claim.adminRemarks = adminRemarks.trim();
    claim.reviewedBy = req.user._id;
    claim.reviewedAt = new Date();
    await claim.save();

    const targetModel = claim.itemType === 'found' ? FoundItem : LostItem;
    const targetId = claim.itemType === 'found' ? claim.foundItem : claim.lostItem;

    if (targetId) {
      if (status === 'approved') {
        await targetModel.findByIdAndUpdate(targetId, { status: 'claimed' });
      } else if (status === 'returned') {
        await targetModel.findByIdAndUpdate(targetId, { status: 'returned' });
      } else if (status === 'rejected') {
        await targetModel.findByIdAndUpdate(targetId, { status: 'open' });
      }
    }

    const statusLabel = status.charAt(0).toUpperCase() + status.slice(1);
    await createNotification({
      userId: claim.claimant,
      title: `Claim ${statusLabel}`,
      message: `Your claim request has been ${status}.${
        adminRemarks.trim() ? ` Remarks: ${adminRemarks.trim()}` : ''
      }`,
      type: 'claim',
      relatedId: claim._id,
    });

    const populated = await Claim.findById(claim._id)
      .populate('lostItem')
      .populate('foundItem')
      .populate('claimant', 'fullName email');

    return res.status(200).json({
      success: true,
      message: `Claim marked as ${status}.`,
      data: {
        claim: hydrateClaim(populated),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createClaim,
  getMyClaims,
  updateClaimStatus,
  hydrateClaim,
};
