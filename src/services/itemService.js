// Бизнес-логика каталога предметов
const { itemRepo } = require('../repositories/itemRepo');

const CLIENT_VISIBLE_STATUS = 'В наличии';

const itemService = {
  // Клиент видит только исправные предметы в наличии
  async listForClient(filters = {}) {
    const all = await itemRepo.list(filters);
    return all.filter(i => i.status === CLIENT_VISIBLE_STATUS && i.condition === 'Исправен');
  },

  async listForStaff(filters = {}) {
    return itemRepo.list(filters);
  },

  async getById(id) {
    return itemRepo.getById(id);
  },

  async create(values, user) {
    if (!values.name || !values.category || !values.inventory_number) {
      const e = new Error('Название, категория и инвентарный номер обязательны');
      e.status = 400;
      throw e;
    }
    return itemRepo.create({
      name: values.name,
      category: values.category,
      inventory_number: values.inventory_number,
      characteristics: values.characteristics || null,
      cost: values.cost || null,
      condition: values.condition || 'Исправен',
      status: values.status || 'В наличии',
      storage_note: values.storage_note || null,
      photo_url: values.photo_url || null
    });
  },

  async update(id, values) {
    const allowed = ['name','category','inventory_number','characteristics','cost','condition','status','storage_note','photo_url'];
    const clean = {};
    for (const k of allowed) if (k in values) clean[k] = values[k];
    return itemRepo.update(id, clean);
  },

  async remove(id) {
    const item = await itemRepo.getById(id);
    if (item && item.status === 'Выдан') {
      const e = new Error('Нельзя удалить выданный предмет');
      e.status = 400;
      throw e;
    }
    return itemRepo.remove(id);
  }
};

module.exports = { itemService };
