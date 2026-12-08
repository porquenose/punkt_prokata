// Бизнес-логика договоров: авторасчёт сроков, продление
const { contractRepo } = require('../repositories/contractRepo');
const { applicationRepo } = require('../repositories/applicationRepo');
const { itemRepo } = require('../repositories/itemRepo');
const { childRepo } = require('../repositories/childRepo');
const { recipientRepo } = require('../repositories/recipientRepo');
const { notificationRepo } = require('../repositories/notificationRepo');
const institution = require('../config/institution');
const { validateContractDates } = require('../validators/contractValidator');
const { addMonths, isChildUnder2, diffBusinessDays } = require('../utils/dateCalc');

async function notify(recipientId, message) {
  await notificationRepo.create({ recipient_id: recipientId, message });
}

async function nextContractNumber(dateStr) {
  const year = dateStr.slice(0, 4);
  const count = await contractRepo.countByYear(year);
  return 'ДП-' + year + '-' + String(count + 1).padStart(3, '0');
}

async function nextAmendmentNumber(contract) {
  // ДС-ГГГГ-№порядковый договора
  return 'ДС-' + new Date().toISOString().slice(0, 4) + '-' + String(contract.id).padStart(3, '0');
}

const contractService = {
  institution,

  async list(user, filters = {}) {
    if (user.role === 'staff') return contractRepo.list(filters);
    const recipient = await recipientRepo.findByUserId(user.id);
    if (!recipient) return [];
    return contractRepo.list({ recipient_id: recipient.id });
  },

  async get(user, id) {
    const contract = await contractRepo.getById(id);
    if (!contract) { const e = new Error('Договор не найден'); e.status = 404; throw e; }
    if (user.role !== 'staff') {
      const recipient = await recipientRepo.findByUserId(user.id);
      if (!recipient || contract.recipient_id !== recipient.id) {
        const e = new Error('Доступ запрещён'); e.status = 403; throw e;
      }
    }
    const issuance = await contractRepo.getIssuanceByContract(id);
    const ret = await contractRepo.getReturnByContract(id);
    return { ...contract, issuance, return: ret };
  },

  // Автоформирование проекта договора при решении «Принято»
  async createFromApplication(applicationId, staffUser, staffProfile) {
    const existing = await contractRepo.getByApplication(applicationId);
    if (existing) return existing;

    const app = await applicationRepo.getById(applicationId);
    if (!app || app.status !== 'Принято') {
      const e = new Error('Договор создаётся только для принятых заявлений'); e.status = 400; throw e;
    }
    const dateStr = new Date().toISOString().slice(0, 10);

    // Младший из детей — контроль 2-летия
    const youngest = await childRepo.youngest(app.recipient_id);
    const childBirth = app.child_birth_date || (youngest ? youngest.birth_date : null);

    const startDate = dateStr;
    let endDate = addMonths(startDate, 6);
    if (childBirth) {
      // не позднее дня достижения 2 лет: 2 года минус 1 день
      const d = new Date(childBirth + 'T00:00:00Z');
      const secondBirthday = new Date(d);
      secondBirthday.setUTCFullYear(secondBirthday.getUTCFullYear() + 2);
      const limit = new Date(secondBirthday);
      limit.setUTCDate(limit.getUTCDate() - 1);
      const limitStr = limit.toISOString().slice(0, 10);
      if (endDate > limitStr) endDate = limitStr;
    }

    const validation = validateContractDates({ start_date: startDate, end_date: endDate, child_birth_date: childBirth });
    if (!validation.valid) {
      const e = new Error('Некорректные сроки договора: ' + validation.errors.join('; '));
      e.status = 400; throw e;
    }

    const contractNumber = await nextContractNumber(dateStr);
    const contract = await contractRepo.create({
      contract_number: contractNumber,
      conclusion_date: dateStr,
      application_id: applicationId,
      recipient_id: app.recipient_id,
      item_id: app.item_id,
      start_date: startDate,
      end_date: endDate,
      status: 'Черновик',
      responsible_person: staffProfile ? (staffProfile.position + ' ' + staffProfile.full_name) : null
    });

    await notify(app.recipient_id, 'Решение принято, сформирован проект договора ' + contractNumber + '. Ожидайте подписания');
    return contract;
  },

  // Продление (доп. соглашение): не позднее чем за 3 рабочих дня, в пределах 2 лет
  async extend(user, contractId, { new_end_date }) {
    const contract = await contractRepo.getById(contractId);
    if (!contract) { const e = new Error('Договор не найден'); e.status = 404; throw e; }
    if (contract.status !== 'Действующий') {
      const e = new Error('Продлить можно только действующий договор'); e.status = 400; throw e;
    }
    const today = new Date().toISOString().slice(0, 10);
    const baseEnd = contract.extended_to || contract.end_date;

    if (diffBusinessDays(today, baseEnd) < 3) {
      const e = new Error('Заявление на продление подаётся не позднее чем за 3 рабочих дня до окончания договора');
      e.status = 400; throw e;
    }

    const app = contract.application_id ? await applicationRepo.getById(contract.application_id) : null;
    const youngest = await childRepo.youngest(contract.recipient_id);
    const childBirth = (app && app.child_birth_date) || (youngest ? youngest.birth_date : null);

    // Новая дата: не более 6 мес от текущей даты окончания
    const maxBySix = addMonths(baseEnd, 6);
    let finalEnd = new_end_date || maxBySix;
    if (finalEnd > maxBySix) finalEnd = maxBySix;
    if (childBirth && !isChildUnder2(childBirth, finalEnd)) {
      const e = new Error('Продление невозможно: достигается предельный возраст ребёнка 2 года');
      e.status = 400; throw e;
    }

    const amendmentNumber = await nextAmendmentNumber(contract);
    const updated = await contractRepo.update(contractId, {
      extended_to: finalEnd,
      amendment_number: amendmentNumber,
      status: 'Продлен доп. соглашением'
    });
    await notify(contract.recipient_id, 'Договор ' + contract.contract_number + ' продлён до ' + finalEnd + ' (' + amendmentNumber + ')');
    return updated;
  }
};

module.exports = { contractService };
