const { Router, raw } = require('express');
const c = require('../controllers/attachments.controller');
const { requireAuth } = require('../middleware/auth');

const router = Router();

// The file is sent as raw bytes. Its type and name travel in X-File-Type and X-File-Name.
const rawFile = raw({ type: 'application/octet-stream', limit: c.MAX_UPLOAD_BYTES });

router.use(requireAuth);

router.post('/', rawFile, c.uploadAttachment);
router.get('/:id', c.getAttachment);
router.delete('/:id', c.deleteAttachment);

module.exports = router;
