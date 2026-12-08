// Маршруты возврата
const express = require('express');
const { returnService } = require('../services/returnService');
const { requireAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');

const router = express.Router();

router.post('/:contractId', requireAuth, requireStaff, async (req, res, next) => {
  try { res.json(await returnService.create(req.user, Number(req.params.contractId), req.body || {})); } catch (e) { next(e); }
});

module.exports = router;
