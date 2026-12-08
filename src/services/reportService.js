// Бизнес-логика отчётов и журналов
const { itemRepo } = require('../repositories/itemRepo');
const { applicationRepo } = require('../repositories/applicationRepo');
const { contractRepo } = require('../repositories/contractRepo');
const { writeoffRepo } = require('../repositories/writeoffRepo');
const { recipientRepo } = require('../repositories/recipientRepo');

const reportService = {
  // 1. Количество выданных предметов за период
  async issuancesReport(dateFrom, dateTo) {
    const issuances = await contractRepo.listIssuances();
    const rows = issuances.filter(i => i.issue_date >= dateFrom && i.issue_date <= dateTo);
    return {
      title: 'Отчёт по количеству выданных предметов',
      period: { from: dateFrom, to: dateTo },
      total: rows.length,
      rows: rows.map(i => ({
        date: i.issue_date,
        act: i.act_number,
        item: i.contracts ? (i.contracts.recipients ? i.contracts.recipients.full_name : '') : '',
        contract: i.contracts ? i.contracts.contract_number : ''
      }))
    };
  },

  // 2. Рейтинг наиболее востребованных предметов
  async demandReport(dateFrom, dateTo) {
    const issuances = await contractRepo.listIssuances();
    const filtered = issuances.filter(i => i.issue_date >= dateFrom && i.issue_date <= dateTo);
    const counts = {};
    for (const i of filtered) {
      const itemId = i.contracts ? i.contracts.item_id : null;
      if (!itemId) continue;
      counts[itemId] = (counts[itemId] || 0) + 1;
    }
    const items = await itemRepo.list({});
    const rows = Object.entries(counts)
      .map(([id, cnt]) => {
        const item = items.find(x => x.id === Number(id));
        return { item: item ? item.name : 'Предмет #' + id, category: item ? item.category : '', count: cnt };
      })
      .sort((a, b) => b.count - a.count);
    return {
      title: 'Отчёт по наиболее востребованным предметам',
      period: { from: dateFrom, to: dateTo },
      rows
    };
  },

  // 3. Отчёт по категориям получателей (на момент подачи заявления)
  async categoriesReport(dateFrom, dateTo) {
    const apps = await applicationRepo.list({ dateFrom, dateTo });
    const counts = {};
    for (const a of apps) {
      const cats = await applicationRepo.getCategories(a.id);
      const label = cats && cats.length ? cats[0].family_categories ? cats[0].family_categories.title : 'Не указана' : 'Не указана';
      counts[label] = (counts[label] || 0) + 1;
    }
    return {
      title: 'Отчёт по категориям получателей',
      period: { from: dateFrom, to: dateTo },
      rows: Object.entries(counts).map(([category, count]) => ({ category, count }))
    };
  },

  // 4. Предметы, подлежащие возврату в заданном промежутке (контроль сроков и просрочек)
  async returnsDueReport(dateFrom, dateTo) {
    const contracts = await contractRepo.list({});
    const today = new Date().toISOString().slice(0, 10);
    const rows = [];
    for (const c of contracts) {
      if (!['Действующий', 'Продлен доп. соглашением'].includes(c.status)) continue;
      const due = c.extended_to || c.end_date;
      if (due >= dateFrom && due <= dateTo) {
        rows.push({ contract: c.contract_number, recipient: c.recipients ? c.recipients.full_name : '', item: c.items ? c.items.name : '', due, overdue: due < today });
      }
    }
    rows.sort((a, b) => (a.due < b.due ? -1 : 1));
    return {
      title: 'Предметы, подлежащие возврату',
      period: { from: dateFrom, to: dateTo },
      rows
    };
  },

  // 5. Журнал учёта заявлений граждан
  async applicationsJournal(dateFrom, dateTo) {
    const apps = await applicationRepo.list({ dateFrom, dateTo });
    return {
      title: 'Журнал учёта заявлений граждан',
      period: { from: dateFrom, to: dateTo },
      rows: apps.map(a => ({
        number: a.app_number || '—',
        date: a.created_at || '—',
        applicant: a.recipients ? a.recipients.full_name : '',
        item: a.items ? a.items.name : '',
        status: a.status,
        decision: a.decision_number || ''
      }))
    };
  },

  // Дополнительно: сводка для панели сотрудника
  async dashboard() {
    const [items, apps, writeoffs] = await Promise.all([
      itemRepo.list({}),
      applicationRepo.list({}),
      writeoffRepo.list({})
    ]);
    const today = new Date().toISOString().slice(0, 10);
    return {
      items_total: items.length,
      items_available: items.filter(i => i.status === 'В наличии').length,
      items_issued: items.filter(i => i.status === 'Выдан').length,
      items_repair: items.filter(i => i.status === 'Требует ремонта').length,
      items_writeoff: items.filter(i => i.status === 'Списан').length,
      writeoffs_total: writeoffs.length,
      apps_submitted: apps.filter(a => a.status === 'Подано').length,
      apps_review: apps.filter(a => a.status === 'На рассмотрении').length,
      apps_accepted: apps.filter(a => a.status === 'Принято').length,
      apps_rejected: apps.filter(a => a.status === 'Отклонено').length,
      overdue_contracts: (await contractRepo.list({})).filter(c =>
        ['Действующий', 'Продлен доп. соглашением'].includes(c.status) &&
        (c.extended_to || c.end_date) < today).length
    };
  }
};

module.exports = { reportService };
