// Маршруты заявлений
const express = require('express');
const { applicationService } = require('../services/applicationService');
const { validateApplication } = require('../validators/applicationValidator');
const { requireAuth, optionalAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');
const { upload } = require('../middlewares/upload');
const { userRepo } = require('../repositories/userRepo');
const { notificationRepo } = require('../repositories/notificationRepo');

const router = express.Router();

// Справочники для формы заявления
router.get('/catalog-data', optionalAuth, async (_req, res, next) => {
  try {
    const [family_categories, documents_catalog] = await Promise.all([
      notificationRepo.listFamilyCategories(),
      notificationRepo.listDocumentsCatalog()
    ]);
    res.json({ family_categories, documents_catalog });
  } catch (e) { next(e); }
});

router.get('/', requireAuth, async (req, res, next) => {
  try { res.json(await applicationService.list(req.user, req.query)); } catch (e) { next(e); }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try { res.json(await applicationService.get(req.user, Number(req.params.id))); } catch (e) { next(e); }
});

router.post('/', requireAuth, upload.any(), async (req, res, next) => {
  try {
    const data = req.body;
    const files = req.files || [];
    if (data.action === 'submit') {
      const validation = validateApplication({ ...data, documents: files.map(f => ({ doc_group: f.fieldname })) });
      if (!validation.valid) return res.status(400).json({ error: validation.errors.join('. ') });
    }
    res.status(201).json(await applicationService.create(req.user, data, files));
  } catch (e) { next(e); }
});

router.put('/:id', requireAuth, upload.any(), async (req, res, next) => {
  try {
    const data = req.body;
    const files = req.files || [];
    if (data.action === 'submit') {
      const existing = await applicationService.get(req.user, Number(req.params.id));
      const allDocs = files.map(f => ({ doc_group: f.fieldname }))
        .concat((existing.documents || []).map(d => ({ doc_group: d.doc_group })));
      const validation = validateApplication({ ...data, documents: allDocs });
      if (!validation.valid) return res.status(400).json({ error: validation.errors.join('. ') });
    }
    res.json(await applicationService.update(req.user, Number(req.params.id), data, files));
  } catch (e) { next(e); }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try { res.json(await applicationService.remove(req.user, Number(req.params.id))); } catch (e) { next(e); }
});

// Сотрудник: перевод на рассмотрение
router.post('/:id/review', requireAuth, requireStaff, async (req, res, next) => {
  try { res.json(await applicationService.startReview(Number(req.params.id), req.user.id)); } catch (e) { next(e); }
});

// Сотрудник: проверка документа
router.post('/documents/:docId/verify', requireAuth, requireStaff, async (req, res, next) => {
  try {
    res.json(await applicationService.verifyDocument(Number(req.params.docId), req.body || {}, req.user));
  } catch (e) { next(e); }
});

// Сотрудник: решение (+ авторождение договора при «Принято»)
router.post('/:id/decision', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const staffProfile = await userRepo.getStaffProfile(req.user.id);
    const result = await applicationService.decide(Number(req.params.id), req.body || {}, req.user, staffProfile);
    if (result.status === 'Принято') {
      const { contractService } = require('../services/contractService');
      await contractService.createFromApplication(Number(req.params.id), req.user, staffProfile);
    }
    res.json(result);
  } catch (e) { next(e); }
});

module.exports = router;
