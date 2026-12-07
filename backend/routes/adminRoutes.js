const express = require('express');
const {
  getDashboardStats,
  getAllUsers,
  updateUserAccount,
  getAllItems,
  getAllClaims,
} = require('../controllers/adminController');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/dashboard', getDashboardStats);
router.get('/users', getAllUsers);
router.put('/users/:id', updateUserAccount);
router.get('/items', getAllItems);
router.get('/claims', getAllClaims);

module.exports = router;
