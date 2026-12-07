const express = require('express');
const { body } = require('express-validator');
const { compareItem, listMatches, getMatchesForItem } = require('../controllers/matchController');
const { requireAuth } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/compare',
  requireAuth,
  [
    body('itemId').isMongoId().withMessage('Valid itemId is required.'),
    body('itemType').optional().isIn(['lost', 'found']).withMessage('itemType must be lost or found.'),
    body('threshold').optional().isFloat({ min: 0, max: 1 }).withMessage('Threshold must be between 0 and 1.'),
    handleValidationErrors,
  ],
  compareItem
);

router.get('/', requireAuth, listMatches);
router.get('/:id', requireAuth, getMatchesForItem);

module.exports = router;
