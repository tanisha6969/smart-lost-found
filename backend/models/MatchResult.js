const mongoose = require('mongoose');

const matchResultSchema = new mongoose.Schema(
  {
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LostItem',
      required: true,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FoundItem',
      required: true,
    },
    imageSimilarity: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    metadataScore: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    combinedScore: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    modelName: {
      type: String,
      default: 'CLIP-ViT-B-32',
    },
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

matchResultSchema.index({ lostItem: 1, foundItem: 1 }, { unique: true });
matchResultSchema.index({ combinedScore: -1 });

module.exports = mongoose.model('MatchResult', matchResultSchema);
