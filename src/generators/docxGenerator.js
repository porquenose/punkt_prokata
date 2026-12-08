// Печатные формы DOCX (официальный пакет docx)
const {
  Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell, WidthType, BorderStyle
} = require('docx');
const institution = require('../config/institution');

const FONT = 'Times New Roman';
const run = (text, opts = {}) => new TextRun({ text: String(text), font: FONT, size: 24, ...opts }); // 24 half-points = 12pt
const p = (text, opts = {}) => new Paragraph({ spacing: { line: 276 }, children: [run(text, opts.run || {})], alignment: opts.align, spacing2: undefined, ...opts.para });
const centered = (text, opts = {}) => p(text, { align: AlignmentType.CENTER, run: { bold: opts.bold !== false, size: opts.size || 24 } });
const label = (l, v) => p(l + ': ' + (v || '________________'));

function header() {
  return [
    centered(institution.fullName.toUpperCase(), { size: 20 }),
    centered('Пункт проката предметов первой необходимости для детей до 2 лет', { size: 18, bold: false }),
    centered('тел.: ' + institution.phone + ', ИНН ' + institution.inn + ', КПП ' + institution.kpp, { size: 18, bold: false }),
    p('')
  ];
}

function sigTable(leftName, rightName) {
  const cell = (t, align) => new TableCell({
    children: [p(t, { align })],
    borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } }
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ children: [cell(leftName, AlignmentType.LEFT), cell(rightName, AlignmentType.RIGHT)] }),
      new TableRow({ children: [cell('_____________ / ____________ /', AlignmentType.LEFT), cell('_____________ / ____________ /', AlignmentType.RIGHT)] })
    ]
  });
}

function fmtDate(d) {
  if (!d) return '«___» ____________ 20___ г.';
  const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  const dt = new Date(d + 'T00:00:00Z');
  return '«' + dt.getUTCDate() + '» ' + months[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear() + ' г.';
}

async function toBuffer(doc) {
  return Packer.toBuffer(doc);
}

function baseDoc(children) {
  return new Document({
    styles: { default: { document: { run: { font: FONT, size: 24 } } } },
    sections: [{
      properties: {
        page: { margin: { top: 1134, bottom: 1134, left: 1701, right: 850 } } // поля по ГОСТ (twips)
      },
      children
    }]
  });
}

const docxGenerator = {
  application(app) {
    return toBuffer(baseDoc([
      ...header(),
      centered('ЗАЯВЛЕНИЕ', { size: 26 }),
      centered('о предоставлении предмета первой необходимости в безвозмездное временное пользование', { bold: false, size: 20 }),
      p('Я, ' + (app.recipients ? app.recipients.full_name : '________________') +
        (app.is_representative ? ', действующий через представителя: ' + (app.rep_full_name || '____________') + ', паспорт ' + (app.rep_passport || '____________') : '') +
        ', прошу предоставить в безвозмездное временное пользование предмет первой необходимости:'),
      centered(app.items ? app.items.name : '________________________'),
      label('Инвентарный номер', app.items ? app.items.inventory_number : ''),
      label('Категория семьи', (app.categories && app.categories[0] && app.categories[0].family_categories) ? app.categories[0].family_categories.title : '____________'),
      label('ФИО ребёнка', app.child_full_name || ''),
      label('Дата рождения ребёнка', app.child_birth_date || ''),
      label('Способ получения решения', app.delivery_method || ''),
      p('Обязуюсь использовать предмет по назначению, обеспечить сохранность и вернуть в установленный срок.'),
      p('Согласие на обработку персональных данных: ' + (app.personal_data_consent ? 'предоставлено' : 'не предоставлено') + '.'),
      p(''),
      sigTable('Дата: ' + fmtDate(app.created_at), 'Подпись заявителя ____________')
    ]));
  },

  grantDecision(app, decision) {
    return toBuffer(baseDoc([
      ...header(),
      centered('РЕШЕНИЕ', { size: 26 }),
      centered('о предоставлении предмета первой необходимости', { bold: false, size: 20 }),
      label('№', decision.decision_number),
      label('Дата', fmtDate(decision.decision_date)),
      p('На основании заявления' + (app.app_number ? ' № ' + app.app_number : '') + ' от ' + fmtDate(app.created_at) +
        ' ПОСТАНОВЛЯЮ: предоставить ' + (app.recipients ? app.recipients.full_name : '') +
        ' в безвозмездное временное пользование предмет: ' + (app.items ? app.items.name : '') +
        ' (инв. № ' + (app.items ? app.items.inventory_number : '') + ').'),
      p(''),
      sigTable(institution.directorPosition, institution.directorName)
    ]));
  },

  rejectDecision(app, decision) {
    return toBuffer(baseDoc([
      ...header(),
      centered('РЕШЕНИЕ', { size: 26 }),
      centered('об отказе в предоставлении предмета первой необходимости', { bold: false, size: 20 }),
      label('№', decision.decision_number),
      label('Дата', fmtDate(decision.decision_date)),
      p('На основании заявления' + (app.app_number ? ' № ' + app.app_number : '') + ' — ОТКАЗАТЬ ' +
        (app.recipients ? app.recipients.full_name : '') + ' в предоставлении предмета первой необходимости.'),
      p('Основание отказа: ' + (decision.rejection_reason || '—')),
      p(''),
      sigTable(institution.directorPosition, institution.directorName)
    ]));
  },

  rejectionNotice(app, decision) {
    return toBuffer(baseDoc([
      ...header(),
      centered('УВЕДОМЛЕНИЕ', { size: 26 }),
      centered('об отказе в предоставлении услуги проката', { bold: false, size: 20 }),
      label('Кому', app.recipients ? app.recipients.full_name : ''),
      p('Уведомляем, что по Вашему заявлению' + (app.app_number ? ' № ' + app.app_number : '') + ' в предоставлении предмета первой необходимости ОТКАЗАНО.'),
      p('Основание: ' + (decision.rejection_reason || '—')),
      p('Решение может быть обжаловано в установленном законодательством порядке.'),
      p(''),
      sigTable(institution.directorPosition, institution.directorName)
    ]));
  },

  contract(contract) {
    const r = contract.recipients || {};
    const it = contract.items || {};
    return toBuffer(baseDoc([
      ...header(),
      centered('ДОГОВОР № ' + contract.contract_number, { size: 26 }),
      centered('о предоставлении предмета первой необходимости во временное безвозмездное пользование', { bold: false, size: 20 }),
      label('Дата заключения', fmtDate(contract.conclusion_date)),
      p(institution.shortName + ' в лице ' + institution.directorPosition + ' ' + institution.directorName + ', именуемое «Заимодавец», с одной стороны, и ' +
        (r.full_name || '______________') + (r.passport_series ? ', паспорт ' + r.passport_series + ' ' + (r.passport_number || '') : '') +
        ', именуемый «Получатель», с другой стороны, заключили настоящий договор о нижеследующем:'),
      p('1. Предмет договора', { run: { bold: true } }),
      p('Заимодавец передаёт Получателю в безвозмездное временное пользование: ' + (it.name || '______________') +
        ', инвентарный № ' + (it.inventory_number || '______') + (it.characteristics ? ', характеристики: ' + it.characteristics : '') +
        (it.cost ? ', стоимость: ' + it.cost + ' руб.' : '') + '.'),
      p('2. Срок пользования', { run: { bold: true } }),
      p('Срок: с ' + contract.start_date + ' по ' + (contract.extended_to || contract.end_date) +
        '. Договор может быть продлён на срок до 6 месяцев путём заключения дополнительного соглашения, но не позднее достижения ребёнком возраста 2 лет.'),
      p('3. Права и обязанности сторон', { run: { bold: true } }),
      p('Получатель обязуется использовать предмет по назначению, обеспечить сохранность, не передавать третьим лицам и вернуть в исправном состоянии в срок, указанный в п. 2.'),
      p('4. Ответственность', { run: { bold: true } }),
      p('При утрате или повреждении предмета Получатель возмещает стоимость ремонта или предмета.'),
      p('5. Реквизиты и подписи сторон', { run: { bold: true } }),
      p(''),
      sigTable('Заимодавец:\n' + institution.shortName, 'Получатель: ' + (r.full_name || '______________'))
    ]));
  },

  issuanceAct(issuance, contract) {
    const it = contract.items || {};
    return toBuffer(baseDoc([
      ...header(),
      centered('АКТ ПРИЁМА-ПЕРЕДАЧИ № ' + (issuance.act_number || ''), { size: 26 }),
      centered('предмета первой необходимости (выдача)', { bold: false, size: 20 }),
      p('По договору № ' + contract.contract_number + ' от ' + fmtDate(contract.conclusion_date) + ' передан:'),
      label('Наименование', it.name || ''),
      label('Инвентарный номер', it.inventory_number || ''),
      label('Дата выдачи', issuance.issue_date),
      label('Состояние при выдаче', issuance.condition_on_issue || 'Исправен'),
      label('Срок возврата', issuance.return_due_date),
      label('Инструктаж по правилам эксплуатации', issuance.safety_instructed ? 'проведён' : 'не проведён'),
      p(''),
      sigTable('Выдал: ' + (issuance.responsible_person || ''), 'Принял: ' + (contract.recipients ? contract.recipients.full_name : ''))
    ]));
  },

  amendment(contract) {
    return toBuffer(baseDoc([
      ...header(),
      centered('ДОПОЛНИТЕЛЬНОЕ СОГЛАШЕНИЕ № ' + (contract.amendment_number || ''), { size: 26 }),
      centered('к договору № ' + contract.contract_number + ' от ' + fmtDate(contract.conclusion_date), { bold: false, size: 20 }),
      p('Стороны договорились продлить срок пользования предметом: ' + (contract.items ? contract.items.name : '') +
        ' (инв. № ' + (contract.items ? contract.items.inventory_number : '') + ') до ' + (contract.extended_to || contract.end_date) + '.'),
      p('Остальные условия договора остаются без изменений.'),
      p(''),
      sigTable('Заимодавец: ' + institution.directorName, 'Получатель: ' + (contract.recipients ? contract.recipients.full_name : ''))
    ]));
  },

  returnAct(ret, contract) {
    const it = contract.items || {};
    return toBuffer(baseDoc([
      ...header(),
      centered('АКТ СДАЧИ-ПРИЁМКИ № ' + (ret.act_number || ''), { size: 26 }),
      centered('предмета первой необходимости (возврат)', { bold: false, size: 20 }),
      p('По договору № ' + contract.contract_number + ' возвращён: ' + (it.name || '') + ' (инв. № ' + (it.inventory_number || '') + ').'),
      label('Дата возврата', ret.return_date),
      label('Состояние при возврате', ret.condition_on_return || ''),
      ret.damages_description ? p('Описание повреждений: ' + ret.damages_description) : p(''),
      label('Требует ремонта', ret.needs_repair ? 'да' : 'нет'),
      p(''),
      sigTable('Принял: ' + (ret.responsible_person || ''), 'Сдал: ' + (contract.recipients ? contract.recipients.full_name : ''))
    ]));
  },

  tableReport(report) {
    const headerRow = new TableRow({
      children: ['№', 'Наименование / содержание', 'Дополнительно'].map(t =>
        new TableCell({ children: [centered(t, { size: 20 })] }))
    });
    const rows = report.rows.map((r, i) => new TableRow({
      children: [
        new TableCell({ children: [p(String(i + 1))] }),
        new TableCell({ children: [p(r.item || r.applicant || r.category || r.contract || '—')] }),
        new TableCell({ children: [p([r.count ? 'количество: ' + r.count : '', r.due ? 'срок: ' + r.due : '', r.status || ''].filter(Boolean).join(', ') || '—')] })
      ]
    }));
    return toBuffer(baseDoc([
      ...header(),
      centered(report.title.toUpperCase(), { size: 26 }),
      centered('за период ' + report.period.from + ' — ' + report.period.to, { bold: false, size: 20 }),
      p(''),
      new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [headerRow, ...rows] })
    ]));
  },

  writeoffAct(record, item) {
    return toBuffer(baseDoc([
      ...header(),
      centered('АКТ СПИСАНИЯ № ' + record.act_number, { size: 26 }),
      label('Дата', record.write_off_date),
      p('Комиссией в составе сотрудников СОГБУ «Монастырщинский КЦСОН» произведён осмотр предмета:'),
      label('Наименование', item.name),
      label('Инвентарный номер', item.inventory_number),
      p('Причина списания: ' + record.reason),
      p('Предмет подлежит списанию с учёта пункта проката.'),
      p(''),
      sigTable('Председатель комиссии: ____________', 'Ответственный: ' + record.responsible_person)
    ]));
  }
};

module.exports = { docxGenerator };
