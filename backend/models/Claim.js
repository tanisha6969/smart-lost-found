const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ['lost', 'found'],
      required: true,
    },
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LostItem',
      default: null,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoundItem',
      default: null,
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    proofOfOwnership: {
      type: String,
      required: [true, 'Proof of ownership is required'],
      trim: true,
      minlength: [10, 'Proof of ownership must be at least 10 characters'],
      maxlength: [2000, 'Proof of ownership cannot exceed 2000 characters'],
    },
    contactInfo: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'returned'],
      default: 'pending',
    },
    adminRemarks: {
      type: String,
      trim: true,
      default: '',
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

claimSchema.index({ claimant: 1, createdAt: -1 });
claimSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Claim', claimSchema);
