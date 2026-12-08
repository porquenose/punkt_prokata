// Бизнес-логика выдачи предметов
const { contractRepo } = require('../repositories/contractRepo');
const { itemRepo } = require('../repositories/itemRepo');
const { notificationRepo } = require('../repositories/notificationRepo');

const issuanceService = {
  // Оформить выдачу: договор -> Действующий, предмет -> Выдан, акт, журнал
  async issue(user, contractId, data) {
    const contract = await contractRepo.getById(contractId);
    if (!contract) { const e = new Error('Договор не найден'); e.status = 404; throw e; }
    if (contract.status !== 'Утвержден') {
      const e = new Error('Выдача доступна только для утверждённых договоров'); e.status = 400; throw e;
    }
    const dateStr = new Date().toISOString().slice(0, 10);
    const responsible = data.responsible_person || contract.responsible_person || null;

    const issuance = await contractRepo.createIssuance({
      contract_id: contractId,
      act_number: 'АП-' + String(contract.id).padStart(3, '0'),
      issue_date: data.issue_date || dateStr,
      condition_on_issue: data.condition_on_issue || 'Исправен',
      return_due_date: contract.extended_to || contract.end_date,
      safety_instructed: !!data.safety_instructed,
      notes: data.notes || null,
      responsible_person: responsible
    });

    await contractRepo.update(contractId, { status: 'Действующий' });
    if (contract.item_id) await itemRepo.update(contract.item_id, { status: 'Выдан' });

    await notificationRepo.create({ recipient_id: contract.recipient_id, message: 'Предмет по договору ' + contract.contract_number + ' выдан. Акт приёма-передачи № ' + issuance.act_number });
    return issuance;
  },

  // Утвердить проект договора (после подписания сторонами)
  async approve(user, contractId) {
    const contract = await contractRepo.getById(contractId);
    if (!contract) { const e = new Error('Договор не найден'); e.status = 404; throw e; }
    if (contract.status !== 'Черновик') {
      const e = new Error('Утвердить можно только договор в статусе Черновик'); e.status = 400; throw e;
    }
    return contractRepo.update(contractId, { status: 'Утвержден' });
  }
};

module.exports = { issuanceService };
