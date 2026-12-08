// Кнопки печатных форм (PDF / DOCX)
const PRINT = {
  // Кнопки для /api/print/<base>/<id>/<doc>?ext=...
  // base: 'applications' | 'contracts' | 'writeoffs' | 'reports/<type>'
  buttons(base, id, docs) {
    const DOC_NAMES = {
      application: 'Заявление',
      grant_decision: 'Решение о предоставлении',
      reject_decision: 'Решение об отказе',
      rejection_notice: 'Уведомление об отказе',
      contract: 'Договор',
      amendment: 'Доп. соглашение',
      issuance_act: 'Акт приёма-передачи',
      return_act: 'Акт сдачи-приёмки',
      writeoff: 'Акт списания',
      report: 'Отчёт'
    };
    return docs.map(d => {
      const name = DOC_NAMES[d] || d;
      const url = (ext) => '/api/print/' + base + '/' + id + '/' + d + '?ext=' + ext;
      return '<span class="btn-group"><button class="btn small secondary" onclick="PRINT.dl(\'' + url('pdf') + '\', \'' + name + '.pdf\')">Печать: ' + name + '</button>' +
        '<button class="btn small secondary" onclick="PRINT.dl(\'' + url('docx') + '\', \'' + name + '.docx\')">Word</button></span>';
    }).join(' ');
  },

  async dl(url, filename) {
    try { await API.download(url, filename); }
    catch (e) { alert(e.message); }
  }
};
