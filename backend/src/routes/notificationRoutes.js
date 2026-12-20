const router = require('express').Router();
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators');
const c = require('../controllers/notificationController');

router.use(protect);

router.get('/', c.getNotifications);
router.put('/read-all', c.markAllRead);
router.put('/:id/read', idParam, validate, c.markRead);

module.exports = router;
