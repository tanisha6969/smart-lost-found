const mongoose = require('mongoose');
const { ITEM_CATEGORIES, ITEM_STATUSES } = require('./LostItem');

const foundItemSchema = new mongoose.Schema(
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
    foundDate: {
      type: Date,
      required: [true, 'Found date is required'],
    },
    foundLocation: {
      type: String,
      required: [true, 'Found location is required'],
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

foundItemSchema.index({ itemName: 'text', description: 'text', foundLocation: 'text' });
foundItemSchema.index({ category: 1, status: 1, foundDate: -1 });
foundItemSchema.index({ reportedBy: 1, createdAt: -1 });

module.exports = mongoose.model('FoundItem', foundItemSchema);
