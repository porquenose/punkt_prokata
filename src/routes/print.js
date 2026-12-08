// Маршруты печатных форм (PDF / DOCX)
const express = require('express');
const { requireAuth } = require('../middlewares/requireAuth');
const requireStaff = require('../middlewares/requireStaff');
const { applicationRepo } = require('../repositories/applicationRepo');
const { contractRepo } = require('../repositories/contractRepo');
const { writeoffRepo } = require('../repositories/writeoffRepo');
const { recipientRepo } = require('../repositories/recipientRepo');
const { pdfGenerator } = require('../generators/pdfGenerator');
const { docxGenerator } = require('../generators/docxGenerator');
const { reportService } = require('../services/reportService');
const { userRepo } = require('../repositories/userRepo');

const router = express.Router();

async function loadApplication(id) {
  const app = await applicationRepo.getById(id);
  if (!app) { const e = new Error('Заявление не найдено'); e.status = 404; throw e; }
  app.categories = await applicationRepo.getCategories(id);
  return app;
}

async function send(docPromise, res, filename) {
  const doc = await docPromise;
  const buf = await doc.getBuffer();
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="' + encodeURIComponent(filename) + '"');
  res.send(Buffer.from(buf));
}

async function sendDocx(bufferPromise, res, filename) {
  const buf = await bufferPromise;
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition', 'attachment; filename="' + encodeURIComponent(filename) + '"');
  res.send(Buffer.from(buf));
}

// Стандартное согласие на обработку персональных данных (пустая форма с реквизитами)
function consentPdf() {
  return pdfGenerator.consent ? pdfGenerator.consent() : null;
}

router.get('/consent.pdf', async (_req, res, next) => {
  try {
    const doc = consentPdf();
    if (!doc) return res.status(404).json({ error: 'Файл не найден' });
    await send(doc, res, 'Согласие_на_ОПД.pdf');
  } catch (e) { next(e); }
});

// --- Формы заявления ---
router.get('/applications/:id/:doc', requireAuth, async (req, res, next) => {
  try {
    const user = req.user;
    const id = Number(req.params.id);
    const app = await loadApplication(id);
    if (user.role !== 'staff') {
      const recipient = await recipientRepo.findByUserId(user.id);
      if (!recipient || app.recipient_id !== recipient.id) {
        return res.status(403).json({ error: 'Доступ запрещён' });
      }
    }
    const ext = req.query.ext || 'pdf';
    const docType = req.params.doc;
    const decision = app.decision || await applicationRepo.getDecisionByApplication(id);
    const contract = await contractRepo.getByApplication(id);

    if (docType === 'application') {
      return ext === 'pdf'
        ? await send(pdfGenerator.application(app), res, 'Заявление.pdf')
        : await sendDocx(docxGenerator.application(app), res, 'Заявление.docx');
    }
    if (docType === 'grant_decision' && decision && decision.decision_type === 'grant') {
      return ext === 'pdf'
        ? await send(pdfGenerator.grantDecision(app, decision), res, 'Решение_о_предоставлении.pdf')
        : await sendDocx(docxGenerator.grantDecision(app, decision), res, 'Решение_о_предоставлении.docx');
    }
    if (docType === 'reject_decision' && decision && decision.decision_type === 'reject') {
      return ext === 'pdf'
        ? await send(pdfGenerator.rejectDecision(app, decision), res, 'Решение_об_отказе.pdf')
        : await sendDocx(docxGenerator.rejectDecision(app, decision), res, 'Решение_об_отказе.docx');
    }
    if (docType === 'rejection_notice' && decision && decision.decision_type === 'reject') {
      return ext === 'pdf'
        ? await send(pdfGenerator.rejectionNotice(app, decision), res, 'Уведомление_об_отказе.pdf')
        : await sendDocx(docxGenerator.rejectionNotice(app, decision), res, 'Уведомление_об_отказе.docx');
    }
    if (docType === 'contract' && contract) {
      return ext === 'pdf'
        ? await send(pdfGenerator.contract(contract), res, 'Договор_' + contract.contract_number + '.pdf')
        : await sendDocx(docxGenerator.contract(contract), res, 'Договор_' + contract.contract_number + '.docx');
    }
    if (docType === 'amendment' && contract && contract.amendment_number) {
      return ext === 'pdf'
        ? await send(pdfGenerator.amendment(contract), res, 'Доп_соглашение.pdf')
        : await sendDocx(docxGenerator.amendment(contract), res, 'Доп_соглашение.docx');
    }
    if (docType === 'issuance_act' && contract) {
      const issuance = await contractRepo.getIssuanceByContract(contract.id);
      if (!issuance) return res.status(404).json({ error: 'Акт не найден: выдача ещё не оформлена' });
      return ext === 'pdf'
        ? await send(pdfGenerator.issuanceAct(issuance, contract), res, 'Акт_приёма-передачи.pdf')
        : await sendDocx(docxGenerator.issuanceAct(issuance, contract), res, 'Акт_приёма-передачи.docx');
    }
    if (docType === 'return_act' && contract) {
      const ret = await contractRepo.getReturnByContract(contract.id);
      if (!ret) return res.status(404).json({ error: 'Акт не найден: возврат ещё не оформлен' });
      return ext === 'pdf'
        ? await send(pdfGenerator.returnAct(ret, contract), res, 'Акт_сдачи-приёмки.pdf')
        : await sendDocx(docxGenerator.returnAct(ret, contract), res, 'Акт_сдачи-приёмки.docx');
    }
    res.status(404).json({ error: 'Документ не найден' });
  } catch (e) { next(e); }
});

// --- Возврат по договору напрямую ---
router.get('/contracts/:id/return_act', requireAuth, async (req, res, next) => {
  try {
    const contract = await contractRepo.getById(Number(req.params.id));
    if (!contract) return res.status(404).json({ error: 'Договор не найден' });
    const ret = await contractRepo.getReturnByContract(contract.id);
    if (!ret) return res.status(404).json({ error: 'Акт не найден: возврат ещё не оформлен' });
    req.params.ext === 'docx'
      ? await sendDocx(docxGenerator.returnAct(ret, contract), res, 'Акт_сдачи-приёмки.docx')
      : await send(pdfGenerator.returnAct(ret, contract), res, 'Акт_сдачи-приёмки.pdf');
  } catch (e) { next(e); }
});

// --- Списание ---
router.get('/writeoffs/:id/:ext', requireAuth, requireStaff, async (req, res, next) => {
  try {
    const list = await writeoffRepo.list({});
    const record = list.find(w => w.id === Number(req.params.id));
    if (!record) return res.status(404).json({ error: 'Акт списания не найден' });
    req.params.ext === 'pdf'
      ? await send(pdfGenerator.writeoffAct(record, record.items || {}), res, 'Акт_списания.pdf')
      : await sendDocx(docxGenerator.writeoffAct(record, record.items || {}), res, 'Акт_списания.docx');
  } catch (e) { next(e); }
});

// --- Отчёты ---
router.get('/reports/:type/:ext', requireAuth, async (req, res, next) => {
  try {
    if (req.user.role !== 'staff') return res.status(403).json({ error: 'Доступ только для сотрудников' });
    const from = req.query.from || '2000-01-01';
    const to = req.query.to || '2999-12-31';
    let report;
    switch (req.params.type) {
      case 'issuances': report = await reportService.issuancesReport(from, to); break;
      case 'demand': report = await reportService.demandReport(from, to); break;
      case 'categories': report = await reportService.categoriesReport(from, to); break;
      case 'returns_due': report = await reportService.returnsDueReport(from, to); break;
      case 'applications_journal': report = await reportService.applicationsJournal(from, to); break;
      default: return res.status(404).json({ error: 'Отчёт не найден' });
    }
    const filename = report.title;
    req.params.ext === 'pdf'
      ? await send(pdfGenerator.tableReport(report), res, filename)
      : await sendDocx(docxGenerator.tableReport(report), res, filename);
  } catch (e) { next(e); }
});

module.exports = router;
