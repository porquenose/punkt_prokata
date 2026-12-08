// Маршруты авторизации и профиля
const express = require('express');
const { authService } = require('../services/authService');
const { requireAuth } = require('../middlewares/requireAuth');
const { notificationRepo } = require('../repositories/notificationRepo');
const { recipientRepo } = require('../repositories/recipientRepo');
const { childRepo } = require('../repositories/childRepo');
const { ageYears } = require('../utils/dateCalc');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { login, password } = req.body || {};
    res.json(await authService.login(login, password));
  } catch (e) { next(e); }
});

router.post('/register', async (req, res, next) => {
  try {
    res.status(201).json(await authService.register(req.body || {}));
  } catch (e) { next(e); }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try { res.json(await authService.getProfile(req.user)); } catch (e) { next(e); }
});

router.put('/profile', requireAuth, async (req, res, next) => {
  try { res.json(await authService.updateProfile(req.user.id, req.body || {})); } catch (e) { next(e); }
});

router.get('/categories', async (_req, res, next) => {
  try { res.json(await notificationRepo.listFamilyCategories()); } catch (e) { next(e); }
});

// Дети клиента
router.get('/children', requireAuth, async (req, res, next) => {
  try {
    const recipient = await recipientRepo.findByUserId(req.user.id);
    if (!recipient) return res.json([]);
    const rows = await childRepo.listByRecipient(recipient.id);
    res.json(rows.map(c => ({ ...c, age: ageYears(c.birth_date) })));
  } catch (e) { next(e); }
});

router.post('/children', requireAuth, async (req, res, next) => {
  try {
    const recipient = await recipientRepo.findByUserId(req.user.id);
    if (!recipient) return res.status(400).json({ error: 'Заполните профиль' });
    const { full_name, birth_date } = req.body || {};
    if (!full_name || !birth_date) return res.status(400).json({ error: 'ФИО и дата рождения обязательны' });
    const child = await childRepo.create({ recipient_id: recipient.id, full_name, birth_date });
    res.status(201).json(child);
  } catch (e) { next(e); }
});

router.put('/children/:id', requireAuth, async (req, res, next) => {
  try {
    const recipient = await recipientRepo.findByUserId(req.user.id);
    const child = await childRepo.getById(req.params.id);
    if (!child || !recipient || child.recipient_id !== recipient.id) {
      return res.status(404).json({ error: 'Ребёнок не найден' });
    }
    const { full_name, birth_date } = req.body || {};
    res.json(await childRepo.update(child.id, {
      full_name: full_name || child.full_name,
      birth_date: birth_date || child.birth_date
    }));
  } catch (e) { next(e); }
});

router.delete('/children/:id', requireAuth, async (req, res, next) => {
  try {
    const recipient = await recipientRepo.findByUserId(req.user.id);
    const child = await childRepo.getById(req.params.id);
    if (!child || !recipient || child.recipient_id !== recipient.id) {
      return res.status(404).json({ error: 'Ребёнок не найден' });
    }
    await childRepo.remove(child.id);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

module.exports = router;
