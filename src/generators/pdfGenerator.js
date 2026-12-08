// Печатные формы PDF (pdfmake, кириллические шрифты Roboto)
const fs = require('fs');
const path = require('path');
const pdfmake = require('pdfmake');
const institution = require('../config/institution');

const fontDir = path.join(__dirname, '..', '..', 'node_modules', 'pdfmake', 'fonts', 'Roboto');
pdfmake.setFonts({
  Roboto: {
    normal: fs.readFileSync(path.join(fontDir, 'Roboto-Regular.ttf')),
    bold: fs.readFileSync(path.join(fontDir, 'Roboto-Medium.ttf')),
    italics: fs.readFileSync(path.join(fontDir, 'Roboto-Italic.ttf')),
    bolditalics: fs.readFileSync(path.join(fontDir, 'Roboto-MediumItalic.ttf'))
  }
});
pdfmake.setLocalAccessPolicy(() => true);

// Официальный стиль: по центру, подписи с подчёркиванием, таблицы подписей
const BASE = { font: 'Roboto', fontSize: 11, lineHeight: 1.25 };
const H = { text: '', bold: true, fontSize: 12, alignment: 'center', margin: [0, 8, 0, 4] };
const CENTER = (t, size = 11, bold = false) => ({ text: t, alignment: 'center', fontSize: size, bold, margin: [0, 2, 0, 2] });
const P = (t) => ({ text: t, alignment: 'justify', margin: [0, 4, 0, 4] });
const LABEL = (label, value) => ({ text: label + ': ' + (value || '________________'), margin: [0, 2, 0, 2] });
const SIG_ROW = (left, right) => ({
  margin: [0, 30, 0, 0],
  columns: [
    { text: left, width: '*', alignment: 'left' },
    { text: right, width: '*', alignment: 'right' }
  ]
});

function headerBlock() {
  return [
    CENTER(institution.fullName.toUpperCase(), 10, true),
    CENTER('Пункт проката предметов первой необходимости для детей до 2 лет', 9),
    { text: 'тел.: ' + institution.phone + ', ИНН ' + institution.inn + ', КПП ' + institution.kpp, alignment: 'center', fontSize: 9, margin: [0, 0, 0, 10] }
  ];
}

function signatureTable(leftName, rightName) {
  return {
    margin: [0, 40, 0, 0],
    table: {
      widths: ['*', '*'],
      body: [[
        { text: leftName, alignment: 'left', fontSize: 10 },
        { text: rightName, alignment: 'right', fontSize: 10 }
      ], [
        { text: '_______________ / ______________ /', alignment: 'left', fontSize: 10 },
        { text: '_______________ / ______________ /', alignment: 'right', fontSize: 10 }
      ], [
        { text: 'М.П.', alignment: 'left', fontSize: 9 },
        { text: '', alignment: 'right', fontSize: 9 }
      ]]
    },
    layout: 'noBorders'
  };
}

function buildDoc(blocks) {
  return pdfmake.createPdf({
    defaultStyle: BASE,
    pageMargins: { top: 60, bottom: 60, left: 80, right: 60 }, // поля по ГОСТ
    content: blocks
  });
}

function fmtDate(d) {
  if (!d) return '«___» ____________ 20___ г.';
  const months = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
  const dt = new Date(d + 'T00:00:00Z');
  return '«' + dt.getUTCDate() + '» ' + months[dt.getUTCMonth()] + ' ' + dt.getUTCFullYear() + ' г.';
}

const pdfGenerator = {
  // 1. Заявление
  application(app) {
    return buildDoc([
      ...headerBlock(),
      CENTER('ЗАЯВЛЕНИЕ', 13, true),
      CENTER('о предоставлении предмета первой необходимости в безвозмездное временное пользование', 10),
      P('Я, ' + (app.recipients ? app.recipients.full_name : '________________') +
        (app.is_representative ? ', действующий через представителя: ' + (app.rep_full_name || '____________') + ', паспорт ' + (app.rep_passport || '____________') : '') +
        ', прошу предоставить в безвозмездное временное пользование предмет первой необходимости:'),
      CENTER((app.items ? app.items.name : '________________________'), 11, true),
      LABEL('Инвентарный номер', app.items ? app.items.inventory_number : ''),
      LABEL('Категория семьи', (app.categories && app.categories[0] && app.categories[0].family_categories) ? app.categories[0].family_categories.title : '____________'),
      LABEL('ФИО ребёнка', app.child_full_name || ''),
      LABEL('Дата рождения ребёнка', app.child_birth_date || ''),
      LABEL('Способ получения решения', app.delivery_method || ''),
      P('Обязуюсь использовать предмет по назначению, обеспечить сохранность и вернуть в установленный срок.'),
      P('Согласие на обработку персональных данных: ' + (app.personal_data_consent ? 'предоставлено' : 'не предоставлено') + '.'),
      SIG_ROW('Дата: ' + fmtDate(app.created_at), 'Подпись заявителя ____________')
    ]);
  },

  // 2. Решение о предоставлении
  grantDecision(app, decision) {
    return buildDoc([
      ...headerBlock(),
      CENTER('РЕШЕНИЕ', 13, true),
      CENTER('о предоставлении предмета первой необходимости в безвозмездное пользование', 10),
      LABEL('№', decision.decision_number),
      LABEL('Дата', fmtDate(decision.decision_date)),
      P('На основании заявления' + (app.app_number ? ' № ' + app.app_number : '') + ' от ' + fmtDate(app.created_at) +
        ' ПОСТАНОВЛЯЮ: предоставить ' + (app.recipients ? app.recipients.full_name : '') +
        ' в безвозмездное временное пользование предмет: ' + (app.items ? app.items.name : '') +
        ' (инв. № ' + (app.items ? app.items.inventory_number : '') + ').' ),
      P('Основание: Порядок создания пунктов проката предметов первой необходимости для детей в возрасте до 2 лет.'),
      SIG_ROW(institution.directorPosition, institution.directorName)
    ]);
  },

  // 3. Решение об отказе
  rejectDecision(app, decision) {
    return buildDoc([
      ...headerBlock(),
      CENTER('РЕШЕНИЕ', 13, true),
      CENTER('об отказе в предоставлении предмета первой необходимости', 10),
      LABEL('№', decision.decision_number),
      LABEL('Дата', fmtDate(decision.decision_date)),
      P('На основании заявления' + (app.app_number ? ' № ' + app.app_number : '') + ' от ' + fmtDate(app.created_at) +
        ' — ОТКАЗАТЬ ' + (app.recipients ? app.recipients.full_name : '') + ' в предоставлении предмета первой необходимости.'),
      P('Основание отказа: ' + (decision.rejection_reason || '—')),
      SIG_ROW(institution.directorPosition, institution.directorName)
    ]);
  },

  // 4. Уведомление об отказе
  rejectionNotice(app, decision) {
    return buildDoc([
      ...headerBlock(),
      CENTER('УВЕДОМЛЕНИЕ', 13, true),
      CENTER('об отказе в предоставлении услуги проката', 10),
      LABEL('Кому', app.recipients ? app.recipients.full_name : ''),
      P('Уведомляем, что по Вашему заявлению' + (app.app_number ? ' № ' + app.app_number : '') +
        ' в предоставлении предмета первой необходимости ОТКАЗАНО.'),
      P('Основание: ' + (decision.rejection_reason || '—')),
      P('Решение может быть обжаловано в установленном законодательством порядке.'),
      SIG_ROW(institution.directorPosition, institution.directorName)
    ]);
  },

  // 5. Договор о предоставлении во временное пользование
  contract(contract) {
    const r = contract.recipients || {};
    const it = contract.items || {};
    return buildDoc([
      ...headerBlock(),
      CENTER('ДОГОВОР № ' + contract.contract_number, 13, true),
      CENTER('о предоставлении предмета первой необходимости во временное безвозмездное пользование', 10),
      LABEL('Дата заключения', fmtDate(contract.conclusion_date)),
      P(institution.shortName + ' в лице ' + institution.directorPosition + ' ' + institution.directorName +
        ', именуемое «Заимодавец», с одной стороны, и ' + (r.full_name || '______________') +
        (r.passport_series ? ', паспорт ' + r.passport_series + ' ' + (r.passport_number || '') : '') +
        (r.registration_address ? ', адрес: ' + r.registration_address : '') +
        ', именуемый «Получатель», с другой стороны, заключили настоящий договор о нижеследующем:'),
      { text: '1. Предмет договора', bold: true, margin: [0, 8, 0, 2] },
      P('Заимодавец передаёт Получателю в безвозмездное временное пользование: ' + (it.name || '______________') +
        ', инвентарный № ' + (it.inventory_number || '______') +
        (it.characteristics ? ', характеристики: ' + it.characteristics : '') +
        (it.cost ? ', стоимость: ' + it.cost + ' руб.' : '') + '.'),
      { text: '2. Срок пользования', bold: true, margin: [0, 8, 0, 2] },
      P('Срок: с ' + contract.start_date + ' по ' + (contract.extended_to || contract.end_date) +
        '. Договор может быть продлён на срок до 6 месяцев путём заключения дополнительного соглашения, но не позднее достижения ребёнком возраста 2 лет.'),
      { text: '3. Права и обязанности сторон', bold: true, margin: [0, 8, 0, 2] },
      P('Получатель обязуется использовать предмет по назначению, обеспечить сохранность, не передавать третьим лицам и вернуть в исправном состоянии в срок, указанный в п. 2.'),
      { text: '4. Ответственность', bold: true, margin: [0, 8, 0, 2] },
      P('При утрате или повреждении предмета Получатель возмещает стоимость ремонта или предмета.'),
      { text: '5. Реквизиты и подписи сторон', bold: true, margin: [0, 8, 0, 2] },
      {
        table: {
          widths: ['*', '*'],
          body: [[
            { text: 'Заимодавец:\n' + institution.fullName + '\nАдрес: ' + institution.address + '\nИНН ' + institution.inn + ', КПП ' + institution.kpp + '\n\n' + institution.directorPosition + '\n\n_______________ / ' + institution.directorName + '/\nМ.П.', alignment: 'left', fontSize: 9 },
            { text: 'Получатель:\n' + (r.full_name || '______________') + '\n' + (r.registration_address ? 'Адрес: ' + r.registration_address + '\n' : '') + (r.phone ? 'Тел.: ' + r.phone + '\n' : '') + '\n\n_______________ / ' + (r.full_name || '__________') + '/', alignment: 'left', fontSize: 9 }
          ]]
        },
        layout: 'noBorders'
      }
    ]);
  },

  // 6. Акт приёма-передачи (выдача)
  issuanceAct(issuance, contract) {
    const it = contract.items || {};
    return buildDoc([
      ...headerBlock(),
      CENTER('АКТ ПРИЁМА-ПЕРЕДАЧИ № ' + (issuance.act_number || ''), 13, true),
      CENTER('предмета первой необходимости (выдача)', 10),
      P('По договору № ' + contract.contract_number + ' от ' + fmtDate(contract.conclusion_date) + ' передан:'),
      LABEL('Наименование', it.name || ''),
      LABEL('Инвентарный номер', it.inventory_number || ''),
      LABEL('Дата выдачи', issuance.issue_date),
      LABEL('Состояние при выдаче', issuance.condition_on_issue || 'Исправен'),
      LABEL('Срок возврата', issuance.return_due_date),
      LABEL('Инструктаж по правилам эксплуатации', issuance.safety_instructed ? 'проведён' : 'не проведён'),
      issuance.notes ? P('Примечания: ' + issuance.notes) : {},
      SIG_ROW('Выдал: ' + (issuance.responsible_person || ''), 'Принял: ' + (contract.recipients ? contract.recipients.full_name : ''))
    ]);
  },

  // 7. Дополнительное соглашение (продление)
  amendment(contract) {
    return buildDoc([
      ...headerBlock(),
      CENTER('ДОПОЛНИТЕЛЬНОЕ СОГЛАШЕНИЕ № ' + (contract.amendment_number || ''), 13, true),
      CENTER('к договору № ' + contract.contract_number + ' от ' + fmtDate(contract.conclusion_date), 10),
      P('Стороны договорились продлить срок пользования предметом: ' + (contract.items ? contract.items.name : '') +
        ' (инв. № ' + (contract.items ? contract.items.inventory_number : '') + ') до ' + (contract.extended_to || contract.end_date) + '.'),
      P('Остальные условия договора остаются без изменений.'),
      SIG_ROW('Заимодавец: ' + institution.directorName, 'Получатель: ' + (contract.recipients ? contract.recipients.full_name : ''))
    ]);
  },

  // 8. Акт сдачи-приёмки (возврат)
  returnAct(ret, contract) {
    const it = contract.items || {};
    return buildDoc([
      ...headerBlock(),
      CENTER('АКТ СДАЧИ-ПРИЁМКИ № ' + (ret.act_number || ''), 13, true),
      CENTER('предмета первой необходимости (возврат)', 10),
      P('По договору № ' + contract.contract_number + ' возвращён: ' + (it.name || '') + ' (инв. № ' + (it.inventory_number || '') + ').'),
      LABEL('Дата возврата', ret.return_date),
      LABEL('Состояние при возврате', ret.condition_on_return || ''),
      ret.damages_description ? P('Описание повреждений: ' + ret.damages_description) : {},
      LABEL('Требует ремонта', ret.needs_repair ? 'да' : 'нет'),
      SIG_ROW('Принял: ' + (ret.responsible_person || ''), 'Сдал: ' + (contract.recipients ? contract.recipients.full_name : ''))
    ]);
  },

  // Табличные формы: журнал заявлений, информация о предметах, акт списания
  tableReport(report) {
    const body = [[
      { text: '№', bold: true }, { text: 'Наименование / содержание', bold: true }, { text: 'Дополнительно', bold: true }
    ]];
    report.rows.forEach((r, i) => {
      const label = r.item || r.applicant || r.category || r.contract || '';
      const extra = [r.count ? 'количество: ' + r.count : '', r.due ? 'срок возврата: ' + r.due : '', r.status || ''].filter(Boolean).join(', ');
      body.push([String(i + 1), label, extra]);
    });
    return buildDoc([
      ...headerBlock(),
      CENTER(report.title.toUpperCase(), 13, true),
      CENTER('за период ' + report.period.from + ' — ' + report.period.to, 10),
      { text: ' ', margin: [0, 6, 0, 0] },
      { table: { widths: ['8%', '*', '*'], body }, layout: 'grid' }
    ]);
  },

  // Стандартная форма согласия на обработку персональных данных
  consent() {
    return buildDoc([
      ...headerBlock(),
      CENTER('СОГЛАСИЕ', 13, true),
      CENTER('на обработку персональных данных', 11, true),
      P('Я, ' + '_______________________________________________' + ', паспорт: серия _______ № ___________, выдан _______________________________,'),
      P('зарегистрированный(ая) по адресу: _______________________________________________,'),
      P('даю согласие СОГБУ «Монастырщинский КЦСОН» (ИНН ' + institution.inn + ', адрес: ' + institution.address + ') на обработку моих персональных данных и персональных данных моего ребёнка: ФИО, дата рождения, паспортные данные, адрес, контактные данные — в целях предоставления государственной услуги по предоставлению предметов первой необходимости в прокат.'),
      P('Согласие действует со дня подписания и может быть отозвано мной в письменной форме в любой момент.'),
      { text: ' ', margin: [0, 20, 0, 0] },
      { text: 'Дата: «___» ____________ 20___ г.', margin: [0, 4, 0, 4] },
      { text: 'Подпись: ________________ / __________________ /', margin: [0, 4, 0, 4] }
    ]);
  },

  writeoffAct(record, item) {
    return buildDoc([
      ...headerBlock(),
      CENTER('АКТ СПИСАНИЯ № ' + record.act_number, 13, true),
      LABEL('Дата', record.write_off_date),
      P('Комиссией в составе сотрудников СОГБУ «Монастырщинский КЦСОН» произведён осмотр предмета:'),
      LABEL('Наименование', item.name),
      LABEL('Инвентарный номер', item.inventory_number),
      P('Причина списания: ' + record.reason),
      P('Предмет подлежит списанию с учёта пункта проката.'),
      SIG_ROW('Председатель комиссии: ____________', 'Ответственный: ' + record.responsible_person)
    ]);
  }
};

module.exports = { pdfGenerator };
