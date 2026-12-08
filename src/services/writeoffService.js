// Бизнес-логика списания предметов
const { writeoffRepo } = require('../repositories/writeoffRepo');
const { itemRepo } = require('../repositories/itemRepo');

const writeoffService = {
  async list(filters = {}) {
    return writeoffRepo.list(filters);
  },

  // Списание: акт, статус предмета -> Списан
  async create(user, data) {
    if (!data.item_id || !data.reason || !data.act_number) {
      const e = new Error('Укажите предмет, причину и номер акта'); e.status = 400; throw e;
    }
    const item = await itemRepo.getById(data.item_id);
    if (!item) { const e = new Error('Предмет не найден'); e.status = 404; throw e; }
    if (item.status === 'Выдан') {
      const e = new Error('Нельзя списать выданный предмет'); e.status = 400; throw e;
    }
    const dateStr = data.write_off_date || new Date().toISOString().slice(0, 10);
    const record = await writeoffRepo.create({
      item_id: data.item_id,
      reason: data.reason,
      write_off_date: dateStr,
      act_number: data.act_number,
      responsible_person: data.responsible_person || 'Специалист пункта проката'
    });
    await itemRepo.update(data.item_id, { status: 'Списан', condition: 'Списан' });
    return record;
  }
};

module.exports = { writeoffService };
