const express = require('express');
const { body } = require('express-validator');
const { getProfile, updateProfile } = require('../controllers/userController');
const { requireAuth } = require('../middleware/auth');
const { handleValidationErrors } = require('../middleware/validate');

const router = express.Router();

router.get('/profile', requireAuth, getProfile);

router.put(
  '/profile',
  requireAuth,
  [
    body('fullName')
      .optional()
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage('Full name must be 2-100 characters.'),
    body('phone').optional().trim().isLength({ max: 30 }).withMessage('Phone number is too long.'),
    body('department').optional().trim().isLength({ max: 100 }).withMessage('Department name is too long.'),
    handleValidationErrors,
  ],
  updateProfile
);

module.exports = router;
