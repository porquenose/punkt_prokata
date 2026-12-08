// Маршруты выдачи
const express = require('express');
const { issuanceService } = require('../services/issuanceService');
const { requireAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');

const router = express.Router();

// Утвердить договор
router.post('/:contractId/approve', requireAuth, requireStaff, async (req, res, next) => {
  try { res.json(await issuanceService.approve(req.user, Number(req.params.contractId))); } catch (e) { next(e); }
});

// Оформить выдачу
router.post('/:contractId/issue', requireAuth, requireStaff, async (req, res, next) => {
  try { res.json(await issuanceService.issue(req.user, Number(req.params.contractId), req.body || {})); } catch (e) { next(e); }
});

module.exports = router;
