// Маршруты каталога предметов
const express = require('express');
const { itemService } = require('../services/itemService');
const { requireAuth, optionalAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');

const router = express.Router();

router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const filters = {
      search: req.query.search,
      category: req.query.category,
      status: req.query.status,
      orderBy: req.query.orderBy || 'name',
      asc: req.query.asc !== 'false'
    };
    if (req.user && req.user.role === 'staff') {
      return res.json(await itemService.listForStaff(filters));
    }
    res.json(await itemService.listForClient(filters));
  } catch (e) { next(e); }
});

router.get('/:id', optionalAuth, async (req, res, next) => {
  try { res.json(await itemService.getById(Number(req.params.id))); } catch (e) { next(e); }
});

router.post('/', requireAuth, requireStaff, async (req, res, next) => {
  try { res.status(201).json(await itemService.create(req.body || {}, req.user)); } catch (e) { next(e); }
});

router.put('/:id', requireAuth, requireStaff, async (req, res, next) => {
  try { res.json(await itemService.update(Number(req.params.id), req.body || {})); } catch (e) { next(e); }
});

router.delete('/:id', requireAuth, requireStaff, async (req, res, next) => {
  try { res.json(await itemService.remove(Number(req.params.id))); } catch (e) { next(e); }
});

module.exports = router;
