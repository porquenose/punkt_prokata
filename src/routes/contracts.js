// Маршруты договоров
const express = require('express');
const { contractService } = require('../services/contractService');
const { requireAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try { res.json(await contractService.list(req.user, req.query)); } catch (e) { next(e); }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try { res.json(await contractService.get(req.user, Number(req.params.id))); } catch (e) { next(e); }
});

// Продление (клиент не позднее чем за 3 рабочих дня; сотрудник — свободно)
router.post('/:id/extend', requireAuth, async (req, res, next) => {
  try { res.json(await contractService.extend(req.user, Number(req.params.id), req.body || {})); } catch (e) { next(e); }
});

module.exports = router;
