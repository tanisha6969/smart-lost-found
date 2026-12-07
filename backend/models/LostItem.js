const mongoose = require('mongoose');

const ITEM_CATEGORIES = [
  'ID Card / Documents',
  'Electronics',
  'Wallet / Purse',
  'Keys',
  'Bag / Backpack',
  'Watch / Jewelry',
  'Books / Stationery',
  'Clothing / Accessories',
  'Other',
];

const ITEM_STATUSES = ['open', 'matched', 'claimed', 'returned', 'flagged', 'closed'];

const lostItemSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: [120, 'Item name cannot exceed 120 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ITEM_CATEGORIES,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    lostDate: {
      type: Date,
      required: [true, 'Lost date is required'],
    },
    lostLocation: {
      type: String,
      required: [true, 'Lost location is required'],
      trim: true,
      maxlength: [200, 'Location cannot exceed 200 characters'],
    },
    imageUrl: {
      type: String,
      required: [true, 'Item image is required'],
      trim: true,
    },
    embedding: {
      type: [Number],
      select: false,
      default: undefined,
    },
    status: {
      type: String,
      enum: ITEM_STATUSES,
      default: 'open',
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

lostItemSchema.index({ itemName: 'text', description: 'text', lostLocation: 'text' });
lostItemSchema.index({ category: 1, status: 1, lostDate: -1 });
lostItemSchema.index({ reportedBy: 1, createdAt: -1 });

module.exports = mongoose.model('LostItem', lostItemSchema);
module.exports.ITEM_CATEGORIES = ITEM_CATEGORIES;
module.exports.ITEM_STATUSES = ITEM_STATUSES;
