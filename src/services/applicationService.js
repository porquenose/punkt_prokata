// Бизнес-логика заявлений: подача, статусы, решения, сроки рассмотрения
const { applicationRepo } = require('../repositories/applicationRepo');
const { recipientRepo } = require('../repositories/recipientRepo');
const { itemRepo } = require('../repositories/itemRepo');
const { notificationRepo } = require('../repositories/notificationRepo');
const { addBusinessDays, isChildUnder2 } = require('../utils/dateCalc');

const STATUSES = ['Черновик', 'Подано', 'На рассмотрении', 'Принято', 'Отклонено'];

const REJECTION_REASONS = [
  'Непредставление или представление не в полном объёме обязательных документов',
  'Выявление в заявлении и (или) представленных документах недостоверных сведений',
  'Отсутствие права на получение предметов первой необходимости в соответствии с Порядком'
];

// Чек-лист межведомственных запросов (6 пунктов)
const INTERDEPARTMENTAL_CHECKS = [
  'Наличие регистрации на территории Смоленской области',
  'Факт рождения ребёнка',
  'Сведения о заключении брака',
  'Сведения об инвалидности ребёнка',
  'Сведения об опеке (попечительстве)',
  'Сведения о многодетности'
];

async function notify(recipientId, applicationId, message) {
  await notificationRepo.create({ recipient_id: recipientId, application_id: applicationId, message });
}

async function nextAppNumber(dateStr) {
  const year = dateStr.slice(0, 4);
  const count = await applicationRepo.countByYear(year);
  return 'ЗАЯВЛ-' + year + '-' + String(count + 1).padStart(3, '0');
}

async function nextDecisionNumber(dateStr, type) {
  const year = dateStr.slice(0, 4);
  const prefix = type === 'grant' ? 'Р-ПР' : 'Р-ОТ';
  const count = await applicationRepo.countByYear(year); // грубая нумерация по году
  return prefix + '-' + year + '-' + String(count + 1).padStart(3, '0');
}

const applicationService = {
  STATUSES,
  REJECTION_REASONS,
  INTERDEPARTMENTAL_CHECKS,

  // Список: клиент — свои заявления без черновиков для сотрудника
  async list(user, filters = {}) {
    if (user.role === 'staff') {
      const f = { ...filters };
      if (!f.status || f.status === 'Черновик') {
        // сотрудник не видит черновики
        const all = await applicationRepo.list({ ...f, status: undefined });
        return all.filter(a => a.status !== 'Черновик');
      }
      return applicationRepo.list(f);
    }
    const recipient = await recipientRepo.findByUserId(user.id);
    if (!recipient) return [];
    return applicationRepo.list({ recipient_id: recipient.id });
  },

  async get(user, id) {
    const app = await applicationRepo.getById(id);
    if (!app) { const e = new Error('Заявление не найдено'); e.status = 404; throw e; }
    if (user.role !== 'staff') {
      const recipient = await recipientRepo.findByUserId(user.id);
      if (!recipient || app.recipient_id !== recipient.id) {
        const e = new Error('Доступ запрещён'); e.status = 403; throw e;
      }
    }
    const [documents, categories, history, decision] = await Promise.all([
      applicationRepo.getDocuments(id),
      applicationRepo.getCategories(id),
      applicationRepo.getHistory(id),
      applicationRepo.getDecisionByApplication(id)
    ]);
    return { ...app, documents, categories, history, decision };
  },

  async create(user, data, files) {
    const recipient = await recipientRepo.findByUserId(user.id);
    if (!recipient) {
      const e = new Error('Заполните профиль в личном кабинете'); e.status = 400; throw e;
    }
    if (!data.child_birth_date || !isChildUnder2(data.child_birth_date)) {
      const e = new Error('Право на услугу имеют семьи с детьми до 2 лет включительно');
      e.status = 400; throw e;
    }

    const isSubmit = data.action === 'submit';
    const dateStr = new Date().toISOString().slice(0, 10);

    // Срок рассмотрения: 1 рабочий день с доп. документами, иначе 2 (межвед запросы)
    const deadline = addBusinessDays(dateStr, data.has_optional_docs ? 1 : 2);

    const app = await applicationRepo.create({
      created_at: isSubmit ? dateStr : null,
      recipient_id: recipient.id,
      item_id: data.item_id || null,
      is_representative: !!data.is_representative,
      rep_type: data.rep_type || null,
      rep_full_name: data.rep_full_name || null,
      rep_passport: data.rep_passport || null,
      rep_phone: data.rep_phone || null,
      has_optional_docs: !!data.has_optional_docs,
      deadline_date: isSubmit ? deadline : null,
      delivery_method: data.delivery_method || null,
      status: isSubmit ? 'Подано' : 'Черновик',
      child_full_name: data.child_full_name || null,
      child_birth_date: data.child_birth_date || null,
      personal_data_consent: !!data.personal_data_consent
    });

    if (isSubmit) {
      const appNumber = await nextAppNumber(dateStr);
      await applicationRepo.update(app.id, { app_number: appNumber });
      await applicationRepo.addHistory({ application_id: app.id, old_status: 'Черновик', new_status: 'Подано', changed_by: user.id });
    }

    // Документы (сканы) — обязательные и дополнительные
    const docs = [];
    for (const f of files || []) {
      docs.push({ doc_group: f.fieldname, doc_title: f.originalname, file_url: '/uploads/' + f.filename, file_name: f.originalname });
    }
    // Стандартный документ согласия на ОПД фиксируется чекбоксом, не файлом
    if (docs.length) await applicationRepo.replaceDocuments(app.id, docs);
    if (data.optional_doc_ids) {
      const ids = Array.isArray(data.optional_doc_ids) ? data.optional_doc_ids : [data.optional_doc_ids];
      const catalog = await notificationRepo.listDocumentsCatalog();
      const extra = catalog.filter(d => ids.includes(String(d.id)) || ids.includes(d.id))
        .map(d => ({ doc_group: 'optional', doc_title: d.title, verification_status: 'На проверке' }));
      if (extra.length) {
        const existing = await applicationRepo.getDocuments(app.id);
        await applicationRepo.replaceDocuments(app.id, existing.concat(extra));
      }
    }
    if (data.family_category) {
      await applicationRepo.setCategories(app.id, [Number(data.family_category)]);
    }

    return applicationRepo.getById(app.id);
  },

  async update(user, id, data, files) {
    const app = await applicationRepo.getById(id);
    if (!app) { const e = new Error('Заявление не найдено'); e.status = 404; throw e; }
    if (user.role !== 'staff') {
      const recipient = await recipientRepo.findByUserId(user.id);
      if (!recipient || app.recipient_id !== recipient.id) {
        const e = new Error('Доступ запрещён'); e.status = 403; throw e;
      }
      if (!['Черновик', 'Подано'].includes(app.status)) {
        const e = new Error('Редактирование недоступно: заявление уже в обработке'); e.status = 400; throw e;
      }
    }

    const isSubmit = data.action === 'submit';
    const dateStr = new Date().toISOString().slice(0, 10);
    const patch = {
      item_id: data.item_id || app.item_id,
      is_representative: data.is_representative !== undefined ? !!data.is_representative : app.is_representative,
      rep_type: data.rep_type ?? app.rep_type,
      rep_full_name: data.rep_full_name ?? app.rep_full_name,
      rep_passport: data.rep_passport ?? app.rep_passport,
      rep_phone: data.rep_phone ?? app.rep_phone,
      has_optional_docs: data.has_optional_docs !== undefined ? !!data.has_optional_docs : app.has_optional_docs,
      delivery_method: data.delivery_method ?? app.delivery_method,
      child_full_name: data.child_full_name ?? app.child_full_name,
      child_birth_date: data.child_birth_date ?? app.child_birth_date,
      personal_data_consent: data.personal_data_consent !== undefined ? !!data.personal_data_consent : app.personal_data_consent
    };

    if (isSubmit && app.status === 'Черновик') {
      patch.status = 'Подано';
      patch.created_at = dateStr;
      patch.deadline_date = addBusinessDays(dateStr, patch.has_optional_docs ? 1 : 2);
      if (!app.app_number) patch.app_number = await nextAppNumber(dateStr);
      await applicationRepo.addHistory({ application_id: id, old_status: app.status, new_status: 'Подано', changed_by: user.id });
      await notify(app.recipient_id, id, 'Заявление ' + (patch.app_number || app.app_number) + ' подано и взято в работу');
    }

    await applicationRepo.update(id, patch);

    if (files && files.length) {
      const existing = await applicationRepo.getDocuments(id);
      const newDocs = files.map(f => ({ doc_group: f.fieldname, doc_title: f.originalname, file_url: '/uploads/' + f.filename, file_name: f.originalname }));
      await applicationRepo.replaceDocuments(id, existing.concat(newDocs));
    }
    if (data.family_category) {
      await applicationRepo.setCategories(id, [Number(data.family_category)]);
    }
    return applicationRepo.getById(id);
  },

  async remove(user, id) {
    const app = await applicationRepo.getById(id);
    if (!app) { const e = new Error('Заявление не найдено'); e.status = 404; throw e; }
    if (user.role !== 'staff') {
      const recipient = await recipientRepo.findByUserId(user.id);
      if (!recipient || app.recipient_id !== recipient.id) {
        const e = new Error('Доступ запрещён'); e.status = 403; throw e;
      }
      if (app.status !== 'Черновик') {
        const e = new Error('Удалить можно только черновик'); e.status = 400; throw e;
      }
    }
    return applicationRepo.remove(id);
  },

  // Перевод в «На рассмотрении»
  async startReview(applicationId, staffUserId) {
    const app = await applicationRepo.getById(applicationId);
    if (!app) { const e = new Error('Заявление не найдено'); e.status = 404; throw e; }
    if (app.status !== 'Подано') {
      const e = new Error('Перевод в рассмотрение доступен только для поданных заявлений'); e.status = 400; throw e;
    }
    await applicationRepo.update(applicationId, { status: 'На рассмотрении' });
    await applicationRepo.addHistory({ application_id: applicationId, old_status: app.status, new_status: 'На рассмотрении', changed_by: staffUserId });
    await notify(app.recipient_id, applicationId, 'Заявление ' + (app.app_number || '') + ' переведено на рассмотрение');
    return applicationRepo.getById(applicationId);
  },

  // Проверка документа сотрудником
  async verifyDocument(documentId, { verification_status, comment }, staffUserId) {
    const doc = await applicationRepo.getDocumentById(documentId);
    if (!doc) { const e = new Error('Документ не найден'); e.status = 404; throw e; }
    const updated = await applicationRepo.updateDocument(documentId, { verification_status, comment });
    const app = await applicationRepo.getById(doc.application_id);
    await notify(app.recipient_id, doc.application_id,
      'Документ «' + doc.doc_title + '»: ' + verification_status + (comment ? '. Комментарий: ' + comment : ''));
    return updated;
  },

  // Решение: принять (бронь предмета) или отклонить (освободить предмет)
  async decide(applicationId, { decision, rejection_reason }, staffUser, staffProfile) {
    const app = await applicationRepo.getById(applicationId);
    if (!app) { const e = new Error('Заявление не найдено'); e.status = 404; throw e; }
    if (!['Подано', 'На рассмотрении'].includes(app.status)) {
      const e = new Error('Решение уже принято по этому заявлению'); e.status = 400; throw e;
    }
    const dateStr = new Date().toISOString().slice(0, 10);

    if (decision === 'grant') {
      const item = await itemRepo.getById(app.item_id);
      if (!item || item.status !== 'В наличии') {
        const e = new Error('Предмет недоступен для брони (выдан или забронирован)'); e.status = 400; throw e;
      }
      const decNumber = await nextDecisionNumber(dateStr, 'grant');
      await applicationRepo.createDecision({
        application_id: applicationId,
        decision_number: decNumber,
        decision_date: dateStr,
        decision_type: 'grant',
        signed_by: staffProfile ? staffProfile.full_name : null
      });
      await applicationRepo.update(applicationId, {
        status: 'Принято',
        decision_number: decNumber,
        decision_date: dateStr,
        right_confirmed: true
      });
      await itemRepo.update(app.item_id, { status: 'Забронирован' });
      await applicationRepo.addHistory({ application_id: applicationId, old_status: app.status, new_status: 'Принято', changed_by: staffUser.id });
      await notify(app.recipient_id, applicationId, 'Решение принято, сформирован проект договора. Ожидайте подписания');
      return { status: 'Принято', decision_number: decNumber };
    }

    if (!rejection_reason || !REJECTION_REASONS.includes(rejection_reason)) {
      const e = new Error('Укажите основание отказа'); e.status = 400; throw e;
    }
    const decNumber = await nextDecisionNumber(dateStr, 'reject');
    await applicationRepo.createDecision({
      application_id: applicationId,
      decision_number: decNumber,
      decision_date: dateStr,
      decision_type: 'reject',
      rejection_reason,
      signed_by: staffProfile ? staffProfile.full_name : null
    });
    await applicationRepo.update(applicationId, {
      status: 'Отклонено',
      decision_number: decNumber,
      decision_date: dateStr,
      rejection_reason
    });
    // Предмет освобождается, если был забронирован по этому заявлению
    if (app.item_id) {
      const item = await itemRepo.getById(app.item_id);
      if (item && item.status === 'Забронирован') await itemRepo.update(app.item_id, { status: 'В наличии' });
    }
    await applicationRepo.addHistory({ application_id: applicationId, old_status: app.status, new_status: 'Отклонено', changed_by: staffUser.id, comment: rejection_reason });
    await notify(app.recipient_id, applicationId, 'По заявлению вынесено решение об отказе. Основание: ' + rejection_reason);
    return { status: 'Отклонено', decision_number: decNumber, rejection_reason };
  }
};

module.exports = { applicationService };
