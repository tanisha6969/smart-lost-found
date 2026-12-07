const express = require('express');
const { getNotifications, markNotificationRead } = require('../controllers/notificationController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, getNotifications);
router.put('/:id/read', requireAuth, markNotificationRead);

module.exports = router;
