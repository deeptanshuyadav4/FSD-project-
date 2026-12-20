const Notification = require('../models/Notification');
const { ApiError } = require('../utils/helpers');

// GET /api/notifications — latest 30 for the logged-in user, plus unread count
const getNotifications = async (req, res) => {
  const [notifications, unread] = await Promise.all([
    Notification.find({ recipient: req.user._id }).sort('-createdAt').limit(30),
    Notification.countDocuments({ recipient: req.user._id, read: false }),
  ]);
  res.json({ notifications, unread });
};

// PUT /api/notifications/:id/read
const markRead = async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { read: true },
    { returnDocument: 'after' }
  );
  if (!n) throw new ApiError(404, 'Notification not found');
  res.json(n);
};

// PUT /api/notifications/read-all
const markAllRead = async (req, res) => {
  await Notification.updateMany({ recipient: req.user._id, read: false }, { read: true });
  res.json({ message: 'All notifications marked as read' });
};

module.exports = { getNotifications, markRead, markAllRead };
