const fs = require('fs');
const path = require('path');
const LostItem = require('../models/LostItem');
const FoundItem = require('../models/FoundItem');
const { generateImageEmbedding } = require('../services/aiService');

function removeUploadedFile(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filePath = path.join(__dirname, '..', imageUrl.replace(/^\/+/, ''));
  if (fs.existsSync(filePath)) {
    fs.unlink(filePath, () => {});
  }
}

function buildItemFilter(query, type, currentUserId) {
  const filter = {};
  const locationField = type === 'lost' ? 'lostLocation' : 'foundLocation';
  const dateField = type === 'lost' ? 'lostDate' : 'foundDate';

  if (query.mine === 'true' && currentUserId) {
    filter.reportedBy = currentUserId;
  }
  if (query.category) {
    filter.category = query.category;
  }
  if (query.status) {
    filter.status = query.status;
  }
  if (query.location) {
    filter[locationField] = { $regex: query.location.trim(), $options: 'i' };
  }
  if (query.search) {
    const regex = { $regex: query.search.trim(), $options: 'i' };
    filter.$or = [{ itemName: regex }, { description: regex }, { category: regex }];
  }
  if (query.dateFrom || query.dateTo) {
    filter[dateField] = {};
    if (query.dateFrom) filter[dateField].$gte = new Date(query.dateFrom);
    if (query.dateTo) {
      const end = new Date(query.dateTo);
      end.setHours(23, 59, 59, 999);
      filter[dateField].$lte = end;
    }
  }
  return filter;
}

async function tryCacheEmbedding(Model, itemId, imageUrl) {
  try {
    const result = await generateImageEmbedding(imageUrl);
    if (result?.embedding?.length) {
      await Model.findByIdAndUpdate(itemId, { embedding: result.embedding });
    }
  } catch {
    // AI service is optional at upload time; matching endpoint handles live computation or 503
  }
}

function createItemHandlers(type) {
  const isLost = type === 'lost';
  const Model = isLost ? LostItem : FoundItem;
  const dateKey = isLost ? 'lostDate' : 'foundDate';
  const locationKey = isLost ? 'lostLocation' : 'foundLocation';

  const createItem = async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'An item image (JPG, PNG, or WEBP) is required.',
        });
      }

      const imageUrl = `/uploads/${req.file.filename}`;
      const doc = await Model.create({
        itemName: req.body.itemName,
        category: req.body.category,
        description: req.body.description,
        [dateKey]: new Date(req.body[dateKey]),
        [locationKey]: req.body[locationKey],
        imageUrl,
        reportedBy: req.user._id,
      });

      // Best-effort async embedding precomputation
      tryCacheEmbedding(Model, doc._id, imageUrl);

      return res.status(201).json({
        success: true,
        message: `${isLost ? 'Lost' : 'Found'} item reported successfully.`,
        data: { item: doc },
      });
    } catch (err) {
      if (req.file) {
        removeUploadedFile(`/uploads/${req.file.filename}`);
      }
      return next(err);
    }
  };

  const listItems = async (req, res, next) => {
    try {
      let currentUserId = null;
      if (req.query.mine === 'true') {
        if (!req.user) {
          return res.status(401).json({
            success: false,
            message: 'Authentication required to filter your own reports.',
          });
        }
        currentUserId = req.user._id;
      }

      const filter = buildItemFilter(req.query, type, currentUserId);
      const items = await Model.find(filter)
        .populate('reportedBy', 'fullName email department')
        .sort({ createdAt: -1 });

      return res.status(200).json({
        success: true,
        data: {
          count: items.length,
          items,
        },
      });
    } catch (err) {
      return next(err);
    }
  };

  const getItemById = async (req, res, next) => {
    try {
      const item = await Model.findById(req.params.id).populate(
        'reportedBy',
        'fullName email department'
      );
      if (!item) {
        return res.status(404).json({
          success: false,
          message: `${isLost ? 'Lost' : 'Found'} item report not found.`,
        });
      }

      return res.status(200).json({
        success: true,
        data: { item },
      });
    } catch (err) {
      return next(err);
    }
  };

  const updateItem = async (req, res, next) => {
    try {
      const item = await Model.findById(req.params.id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: `${isLost ? 'Lost' : 'Found'} item report not found.`,
        });
      }

      const isOwner = item.reportedBy.toString() === req.user._id.toString();
      const isAdmin = req.user.role === 'admin';
      if (!isOwner && !isAdmin) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to edit this report.',
        });
      }

      const updates = {};
      if (req.body.itemName !== undefined) updates.itemName = req.body.itemName;
      if (req.body.category !== undefined) updates.category = req.body.category;
      if (req.body.description !== undefined) updates.description = req.body.description;
      if (req.body[dateKey] !== undefined) updates[dateKey] = new Date(req.body[dateKey]);
      if (req.body[locationKey] !== undefined) updates[locationKey] = req.body[locationKey];
      if (req.body.status !== undefined && isAdmin) {
        updates.status = req.body.status;
      }

      if (req.file) {
        removeUploadedFile(item.imageUrl);
        updates.imageUrl = `/uploads/${req.file.filename}`;
        updates.embedding = undefined;
      }

      const updated = await Model.findByIdAndUpdate(item._id, updates, {
        new: true,
        runValidators: true,
      }).populate('reportedBy', 'fullName email department');

      if (req.file) {
        tryCacheEmbedding(Model, updated._id, updated.imageUrl);
      }

      return res.status(200).json({
        success: true,
        message: 'Item report updated successfully.',
        data: { item: updated },
      });
    } catch (err) {
      return next(err);
    }
  };

  const deleteItem = async (req, res, next) => {
    try {
      const item = await Model.findById(req.params.id);
      if (!item) {
        return res.status(404).json({
          success: false,
          message: `${isLost ? 'Lost' : 'Found'} item report not found.`,
        });
      }

      const isOwner = item.reportedBy.toString() === req.user._id.toString();
      const isAdmin = req.user.role === 'admin';
      if (!isOwner && !isAdmin) {
        return res.status(403).json({
          success: false,
          message: 'You do not have permission to delete this report.',
        });
      }

      removeUploadedFile(item.imageUrl);
      await Model.findByIdAndDelete(item._id);

      return res.status(200).json({
        success: true,
        message: 'Item report deleted successfully.',
      });
    } catch (err) {
      return next(err);
    }
  };

  return {
    createItem,
    listItems,
    getItemById,
    updateItem,
    deleteItem,
  };
}

module.exports = {
  lostController: createItemHandlers('lost'),
  foundController: createItemHandlers('found'),
};
