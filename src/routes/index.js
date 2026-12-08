// Сборка всех роутеров API
const express = require('express');

const router = express.Router();

router.use('/auth', require('./auth'));
router.use('/items', require('./items'));
router.use('/applications', require('./applications'));
router.use('/contracts', require('./contracts'));
router.use('/issuances', require('./issuances'));
router.use('/returns', require('./returns'));
router.use('/writeoffs', require('./writeoffs'));
router.use('/reports', require('./reports'));
router.use('/notifications', require('./notifications'));

module.exports = router;
