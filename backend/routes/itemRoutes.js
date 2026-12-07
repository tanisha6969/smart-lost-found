const express = require('express');
const { body } = require('express-validator');
const { lostController, foundController } = require('../controllers/itemController');
const { requireAuth, optionalAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { handleValidationErrors } = require('../middleware/validate');
const { ITEM_CATEGORIES } = require('../models/LostItem');

const router = express.Router();

const lostValidators = [
  body('itemName').trim().notEmpty().withMessage('Item name is required.'),
  body('category').isIn(ITEM_CATEGORIES).withMessage('Invalid item category.'),
  body('description').trim().isLength({ min: 5 }).withMessage('Description must be at least 5 characters.'),
  body('lostDate').isISO8601().withMessage('Valid lost date is required.'),
  body('lostLocation').trim().notEmpty().withMessage('Lost location is required.'),
  handleValidationErrors,
];

const foundValidators = [
  body('itemName').trim().notEmpty().withMessage('Item name is required.'),
  body('category').isIn(ITEM_CATEGORIES).withMessage('Invalid item category.'),
  body('description').trim().isLength({ min: 5 }).withMessage('Description must be at least 5 characters.'),
  body('foundDate').isISO8601().withMessage('Valid found date is required.'),
  body('foundLocation').trim().notEmpty().withMessage('Found location is required.'),
  handleValidationErrors,
];

// Lost Items
router.post('/lost', requireAuth, upload.single('image'), lostValidators, lostController.createItem);
router.get('/lost', optionalAuth, lostController.listItems);
router.get('/lost/:id', lostController.getItemById);
router.put('/lost/:id', requireAuth, upload.single('image'), lostController.updateItem);
router.delete('/lost/:id', requireAuth, lostController.deleteItem);

// Found Items
router.post('/found', requireAuth, upload.single('image'), foundValidators, foundController.createItem);
router.get('/found', optionalAuth, foundController.listItems);
router.get('/found/:id', foundController.getItemById);
router.put('/found/:id', requireAuth, upload.single('image'), foundController.updateItem);
router.delete('/found/:id', requireAuth, foundController.deleteItem);

module.exports = router;
