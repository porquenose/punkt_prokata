// Отчёты и журналы (сотрудник)
const REPORTS = {
  types: [
    ['issuances', 'Количество выданных предметов'],
    ['demand', 'Наиболее востребованные предметы'],
    ['categories', 'Категории получателей'],
    ['returns_due', 'Предметы, подлежащие возврату'],
    ['applications_journal', 'Журнал учёта заявлений']
  ],

  async render(main) {
    main.innerHTML = '<div class="panel"><h2>Отчёты</h2>' +
      '<div class="form-row">' +
      '<div><label>С даты</label><input type="date" id="repFrom" value="' + new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10) + '"></div>' +
      '<div><label>По дату</label><input type="date" id="repTo" value="' + new Date().toISOString().slice(0, 10) + '"></div>' +
      '</div><div id="repBody" class="muted">Выберите отчёт.</div></div>';

    const body = document.getElementById('repBody');
    body.innerHTML = REPORTS.types.map(([id, t]) =>
      '<p><button class="btn secondary" data-rep="' + id + '">' + t + '</button> ' +
      PRINT.buttons('reports/' + id, '', ['report']) + '</p>').join('');

    body.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => REPORTS.load(b.dataset.rep));
    REPORTS.load = REPORTS.load.bind(REPORTS);
  },

  async load(type) {
    const from = document.getElementById('repFrom').value;
    const to = document.getElementById('repTo').value;
    try {
      const report = await API.get('/api/reports/' + type + '?from=' + from + '&to=' + to);
      const body = document.getElementById('repBody');
      const rows = report.rows || [];
      body.innerHTML = '<h2>' + report.title + '</h2>' +
        '<p class="muted">Период: ' + report.period.from + ' — ' + report.period.to + '</p>' +
        (rows.length
          ? '<div class="table-wrap"><table><thead><tr>' +
            Object.keys(rows[0]).map(k => '<th>' + k + '</th>').join('') +
            '</tr></thead><tbody>' +
            rows.map(r => '<tr>' + Object.values(r).map(v => '<td>' + (v === null || v === undefined ? '' : v) + '</td>').join('') + '</tr>').join('') +
            '</tbody></table></div>'
          : '<p class="muted">Нет данных за период.</p>');
    } catch (e) { alert(e.message); }
  }
};
