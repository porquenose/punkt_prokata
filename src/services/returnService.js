// Бизнес-логика возврата предметов
const { contractRepo } = require('../repositories/contractRepo');
const { itemRepo } = require('../repositories/itemRepo');
const { notificationRepo } = require('../repositories/notificationRepo');

const returnService = {
  // Оформить возврат: акт сдачи-приёмки, закрытие договора, статус предмета
  async create(user, contractId, data) {
    const contract = await contractRepo.getById(contractId);
    if (!contract) { const e = new Error('Договор не найден'); e.status = 404; throw e; }
    if (!['Действующий', 'Продлен доп. соглашением'].includes(contract.status)) {
      const e = new Error('Возврат доступен только для действующих договоров'); e.status = 400; throw e;
    }
    const dateStr = new Date().toISOString().slice(0, 10);
    const condition = data.condition_on_return || 'Исправен';

    const ret = await contractRepo.createReturn({
      contract_id: contractId,
      act_number: 'АС-В-' + String(contract.id).padStart(3, '0'),
      return_date: data.return_date || dateStr,
      condition_on_return: condition,
      damages_description: data.damages_description || null,
      needs_repair: !!data.needs_repair,
      responsible_person: data.responsible_person || contract.responsible_person || null
    });

    // Закрытие договора
    await contractRepo.update(contractId, { status: 'Закрыт' });

    // Статус предмета по результату возврата
    if (contract.item_id) {
      let itemStatus = 'В наличии';
      if (condition === 'Непригоден') itemStatus = 'Под списанием';
      else if (condition === 'Поврежден' || data.needs_repair) itemStatus = 'Требует ремонта';
      await itemRepo.update(contract.item_id, { status: itemStatus });
    }

    await notificationRepo.create({ recipient_id: contract.recipient_id, message: 'Возврат по договору ' + contract.contract_number + ' оформлен. Акт сдачи-приёмки № ' + ret.act_number });
    return ret;
  }
};

module.exports = { returnService };
