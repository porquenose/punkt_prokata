// Маршруты списания
const express = require('express');
const { writeoffService } = require('../services/writeoffService');
const { requireAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');

const router = express.Router();

router.get('/', requireAuth, requireStaff, async (req, res, next) => {
  try { res.json(await writeoffService.list(req.query)); } catch (e) { next(e); }
});

router.post('/', requireAuth, requireStaff, async (req, res, next) => {
  try { res.status(201).json(await writeoffService.create(req.user, req.body || {})); } catch (e) { next(e); }
});

module.exports = router;
