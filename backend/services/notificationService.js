const Notification = require('../models/Notification');

async function createNotification({ userId, title, message, type = 'system', relatedId = null }) {
  if (!userId) return null;
  return Notification.create({
    user: userId,
    title,
    message,
    type,
    relatedId,
  });
}

module.exports = {
  createNotification,
};
