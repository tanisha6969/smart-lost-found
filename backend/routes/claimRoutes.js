const express = require('express');
const { body } = require('express-validator');
const { createClaim, getMyClaims, updateClaimStatus } = require('../controllers/claimController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/',
  requireAuth,
  [
    body('itemId').isMongoId().withMessage('Valid itemId is required.'),
    body('itemType').optional().isIn(['lost', 'found']).withMessage('itemType must be lost or found.'),
    body('proofOfOwnership')
      .trim()
      .isLength({ min: 10 })
      .withMessage('Proof of ownership must be at least 10 characters.'),
    handleValidationErrors,
  ],
  createClaim
);

router.get('/my', requireAuth, getMyClaims);

router.put(
  '/:id/status',
  requireAuth,
  requireAdmin,
  [
    body('status')
      .isIn(['approved', 'rejected', 'returned'])
      .withMessage('Status must be approved, rejected, or returned.'),
    handleValidationErrors,
  ],
  updateClaimStatus
);

module.exports = router;
