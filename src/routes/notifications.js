// Маршруты уведомлений
const express = require('express');
const { notificationService } = require('../services/notificationService');
const { requireAuth } = require('../middlewares/requireAuth');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try { res.json(await notificationService.list(req.user)); } catch (e) { next(e); }
});

router.post('/mark-read', requireAuth, async (req, res, next) => {
  try { res.json(await notificationService.markRead(req.user, (req.body || {}).ids)); } catch (e) { next(e); }
});

router.get('/catalog/family-categories', async (_req, res, next) => {
  try { res.json(await notificationService.familyCategories()); } catch (e) { next(e); }
});

router.get('/catalog/documents', async (_req, res, next) => {
  try { res.json(await notificationService.documentsCatalog()); } catch (e) { next(e); }
});

module.exports = router;
