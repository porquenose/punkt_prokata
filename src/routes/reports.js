// Маршруты отчётов
const express = require('express');
const { reportService } = require('../services/reportService');
const { requireAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');

const router = express.Router();

router.use(requireAuth, requireStaff);

router.get('/dashboard', async (_req, res, next) => {
  try { res.json(await reportService.dashboard()); } catch (e) { next(e); }
});

const REPORTS = {
  issuances: reportService.issuancesReport,
  demand: reportService.demandReport,
  categories: reportService.categoriesReport,
  returns_due: reportService.returnsDueReport,
  applications_journal: reportService.applicationsJournal
};

router.get('/:type', async (req, res, next) => {
  try {
    const fn = REPORTS[req.params.type];
    if (!fn) return res.status(404).json({ error: 'Отчёт не найден' });
    const from = req.query.from || '2000-01-01';
    const to = req.query.to || '2999-12-31';
    res.json(await fn(from, to));
  } catch (e) { next(e); }
});

module.exports = router;
