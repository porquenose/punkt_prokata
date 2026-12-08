// АРМ сотрудника: каталог, заявления, договоры, выдача, возврат, списания
const STAFF = {
  sub: 'dashboard',

  async render(main) {
    main.innerHTML = '<div class="tabs" id="staffTabs"></div><div id="staffBody"></div>';
    const tabs = [
      ['dashboard', 'Сводка'], ['items', 'Каталог (склад)'], ['applications', 'Заявления'],
      ['contracts', 'Договоры и выдача'], ['returns', 'Возвраты'], ['writeoffs', 'Списания']
    ];
    const tabsEl = document.getElementById('staffTabs');
    tabsEl.innerHTML = tabs.map(([id, t]) =>
      '<button data-st="' + id + '" class="' + (STAFF.sub === id ? 'active' : '') + '">' + t + '</button>').join('');
    tabsEl.onclick = (e) => {
      const b = e.target.closest('button[data-st]');
      if (b) { STAFF.sub = b.dataset.st; STAFF.render(main); return; }
    };
    const body = document.getElementById('staffBody');
    const map = {
      dashboard: STAFF.renderDashboard, items: STAFF.renderItems, applications: STAFF.renderApplications,
      contracts: STAFF.renderContracts, returns: STAFF.renderReturns, writeoffs: STAFF.renderWriteoffs
    };
    await map[STAFF.sub](body);
  },

  async renderDashboard(body) {
    const d = await API.get('/api/reports/dashboard');
    body.innerHTML = '<div class="grid-cards">' + [
      ['Всего предметов', d.items_total], ['В наличии', d.items_available], ['Выдано', d.items_issued],
      ['Требует ремонта', d.items_repair], ['Списано', d.items_writeoff],
      ['Заявлений подано', d.apps_submitted], ['На рассмотрении', d.apps_review],
      ['Принято', d.apps_accepted], ['Отклонено', d.apps_rejected], ['Просрочено договоров', d.overdue_contracts]
    ].map(([t, v]) => '<div class="card"><span class="muted">' + t + '</span><h2>' + v + '</h2></div>').join('') + '</div>';
  },

  // ---- Каталог ----
  async renderItems(body) {
    const items = await API.get('/api/items?orderBy=name');
    body.innerHTML = '<div class="panel"><h2>Предметы проката</h2>' +
      '<button class="btn" id="addItemBtn">Добавить предмет</button>' +
      '<div class="table-wrap"><table><thead><tr><th>Название</th><th>Категория</th><th>Инв. №</th><th>Состояние</th><th>Статус</th><th></th></tr></thead><tbody>' +
      items.map(i => '<tr><td>' + i.name + '</td><td>' + i.category + '</td><td>' + i.inventory_number + '</td>' +
        '<td>' + (i.condition || '') + '</td><td><span class="badge ' +
        (i.status === 'В наличии' ? 'ok' : i.status === 'Выдан' || i.status === 'Списан' ? 'err' : 'warn') + '">' + i.status + '</span></td>' +
        '<td class="actions"><button class="btn small secondary" data-editit="' + i.id + '">Изменить</button> ' +
        '<button class="btn small danger" data-delit="' + i.id + '">Удалить</button></td></tr>').join('') +
      '</tbody></table></div></div>';

    document.getElementById('addItemBtn').onclick = () => STAFF.itemModal(null);
    body.querySelectorAll('[data-editit]').forEach(b => b.onclick = async () => {
      const item = await API.get('/api/items/' + b.dataset.editit);
      STAFF.itemModal(item);
    });
    body.querySelectorAll('[data-delit]').forEach(b => b.onclick = async () => {
      if (!confirm('Удалить предмет?')) return;
      try { await API.delete('/api/items/' + b.dataset.delit); APP.render(); }
      catch (e) { alert(e.message); }
    });
  },

  itemModal(item) {
    MODAL.open(item ? 'Изменить предмет' : 'Новый предмет', `
      <form id="itemF">
        <label>Название *</label><input name="name" required value="${item ? item.name : ''}">
        <div class="form-row">
          <div><label>Категория *</label><input name="category" required value="${item ? item.category : ''}"></div>
          <div><label>Инвентарный номер *</label><input name="inventory_number" required value="${item ? item.inventory_number : ''}"></div>
        </div>
        <label>Характеристики</label><textarea name="characteristics" rows="2">${item ? item.characteristics || '' : ''}</textarea>
        <div class="form-row">
          <div><label>Стоимость (руб.)</label><input name="cost" type="number" step="0.01" value="${item ? item.cost || '' : ''}"></div>
          <div><label>Состояние</label>
            <select name="condition">
              ${['Исправен','Требует ремонта','Списан'].map(c => '<option' + (item && item.condition === c ? ' selected' : '') + '>' + c + '</option>').join('')}
            </select></div>
          <div><label>Статус</label>
            <select name="status">
              ${['В наличии','Забронирован','Выдан','Требует ремонта','Списан'].map(s => '<option' + (item && item.status === s ? ' selected' : '') + '>' + s + '</option>').join('')}
            </select></div>
        </div>
        <label>Примечание о хранении</label><input name="storage_note" value="${item ? item.storage_note || '' : ''}">
        <div class="actions"><button class="btn">Сохранить</button></div>
      </form>`);
    document.getElementById('itemF').onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      try {
        if (item) await API.put('/api/items/' + item.id, v);
        else await API.post('/api/items', v);
        MODAL.close(); APP.render();
      } catch (err) { alert(err.message); }
    };
  },

  // ---- Заявления ----
  async renderApplications(body) {
    const apps = await API.get('/api/applications');
    body.innerHTML = '<div class="panel"><h2>Очередь заявлений</h2><div class="table-wrap"><table>' +
      '<thead><tr><th>№</th><th>Дата</th><th>Заявитель</th><th>Предмет</th><th>Статус</th><th>Срок</th><th>Действия</th></tr></thead><tbody>' +
      apps.map(a => '<tr>' +
        '<td>' + (a.app_number || '—') + '</td><td>' + (a.created_at || '') + '</td>' +
        '<td>' + (a.recipients ? a.recipients.full_name : '') + '</td>' +
        '<td>' + (a.items ? a.items.name : '') + '</td>' +
        '<td><span class="badge ' + (a.status === 'Принято' ? 'ok' : a.status === 'Отклонено' ? 'err' : 'warn') + '">' + a.status + '</span></td>' +
        '<td>' + (a.deadline_date || '') + '</td>' +
        '<td class="actions"><button class="btn small secondary" data-view="' + a.id + '">Открыть</button></td></tr>').join('') +
      '</tbody></table></div></div>';

    body.querySelectorAll('[data-view]').forEach(b => b.onclick = () => STAFF.applicationModal(Number(b.dataset.view)));
  },

  async applicationModal(id) {
    const a = await API.get('/api/applications/' + id);
    const reasons = [
      'Непредставление или представление не в полном объёме обязательных документов',
      'Выявление в заявлении и (или) представленных документах недостоверных сведений',
      'Отсутствие права на получение предметов первой необходимости в соответствии с Порядком'
    ];
    MODAL.open('Заявление ' + (a.app_number || id), `
      <p><strong>Заявитель:</strong> ${a.recipients ? a.recipients.full_name : '—'}</p>
      <p><strong>Ребёнок:</strong> ${a.child_full_name || '—'} (${a.child_birth_date || ''})</p>
      <p><strong>Предмет:</strong> ${a.items ? a.items.name + ' (инв. № ' + a.items.inventory_number + ')' : '—'}</p>
      ${a.is_representative ? '<p><strong>Представитель:</strong> ' + (a.rep_full_name || '') + ', ' + (a.rep_type || '') + '</p>' : ''}
      <p><strong>Способ получения решения:</strong> ${a.delivery_method || '—'}</p>
      <h3>Документы</h3>
      ${(a.documents || []).map(d =>
        '<div style="margin-bottom:10px"><strong>' + d.doc_title + '</strong> — <span class="badge ' +
        (d.verification_status === 'Соответствует' ? 'ok' : d.verification_status === 'Не соответствует' ? 'err' : 'warn') + '">' +
        (d.verification_status || 'На проверке') + '</span>' +
        (d.file_url ? ' <a href="' + d.file_url + '" target="_blank">просмотр</a>' : '') +
        '<div class="form-row" style="margin-top:4px">' +
        '<select data-doc="' + d.id + '">' +
        ['На проверке', 'Соответствует', 'Не соответствует'].map(s => '<option' + (d.verification_status === s ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select><input placeholder="Комментарий" data-comment="' + d.id + '" value="' + (d.comment || '') + '">' +
        '</div><button class="btn small" data-verify="' + d.id + '">Проверить документ</button></div>').join('')}
      <div class="notice err" id="decErr" style="display:none"></div>
      <div class="actions">
        ${a.status === 'Подано' ? '<button class="btn" id="toReview">На рассмотрение</button>' : ''}
        ${['Подано', 'На рассмотрении'].includes(a.status) ? `
          <button class="btn" id="grantBtn">Принято</button>
          <select id="rejectionSel"><option value="">— основание отказа —</option>
            ${reasons.map(r => '<option value="' + r + '">' + r + '</option>').join('')}
          </select>
          <button class="btn danger" id="rejectBtn">Отклонено</button>` : ''}
        ${a.status === 'Принято' ? '<span class="badge ok">Сформирован проект договора</span>' : ''}
      </div>`);

    const refresh = () => { MODAL.close(); APP.render(); };

    document.querySelectorAll('[data-verify]').forEach(btn => btn.onclick = async () => {
      const docId = btn.dataset.verify;
      const status = document.querySelector('[data-doc="' + docId + '"]').value;
      const comment = document.querySelector('[data-comment="' + docId + '"]').value;
      try { await API.post('/api/applications/documents/' + docId + '/verify', { verification_status: status, comment }); refresh(); }
      catch (e) { alert(e.message); }
    });

    const reviewBtn = document.getElementById('toReview');
    if (reviewBtn) reviewBtn.onclick = async () => {
      try { await API.post('/api/applications/' + id + '/review', {}); refresh(); }
      catch (e) { alert(e.message); }
    };

    const grantBtn = document.getElementById('grantBtn');
    if (grantBtn) grantBtn.onclick = async () => {
      try { await API.post('/api/applications/' + id + '/decision', { decision: 'grant' }); refresh(); }
      catch (e) { STAFF.showDecErr(e.message); }
    };
    const rejectBtn = document.getElementById('rejectBtn');
    if (rejectBtn) rejectBtn.onclick = async () => {
      const reason = document.getElementById('rejectionSel').value;
      if (!reason) return STAFF.showDecErr('Выберите основание отказа');
      try { await API.post('/api/applications/' + id + '/decision', { decision: 'reject', rejection_reason: reason }); refresh(); }
      catch (e) { STAFF.showDecErr(e.message); }
    };
  },

  showDecErr(msg) {
    const el = document.getElementById('decErr');
    if (el) { el.textContent = msg; el.style.display = 'block'; }
  },

  // ---- Договоры и выдача ----
  async renderContracts(body) {
    const contracts = await API.get('/api/contracts');
    body.innerHTML = '<div class="panel"><h2>Договоры</h2><div class="table-wrap"><table>' +
      '<thead><tr><th>№</th><th>Получатель</th><th>Предмет</th><th>Срок</th><th>Статус</th><th>Действия</th></tr></thead><tbody>' +
      contracts.map(c => '<tr>' +
        '<td>' + c.contract_number + '</td>' +
        '<td>' + (c.recipients ? c.recipients.full_name : '') + '</td>' +
        '<td>' + (c.items ? c.items.name : '') + '</td>' +
        '<td>' + c.start_date + ' — ' + (c.extended_to || c.end_date) + '</td>' +
        '<td><span class="badge ' + (c.status === 'Действующий' ? 'ok' : 'info') + '">' + c.status + '</span></td>' +
        '<td class="actions">' +
        PRINT.buttons('applications', c.application_id, ['contract', 'amendment']) +
        (c.status === 'Черновик' ? '<button class="btn small" data-approve="' + c.id + '">Утвердить</button>' : '') +
        (c.status === 'Утвержден' ? '<button class="btn small" data-issue="' + c.id + '">Оформить выдачу</button>' : '') +
        (c.status === 'Действующий' ? '<button class="btn small secondary" data-extendc="' + c.id + '">Продлить</button> ' +
          '<button class="btn small danger" data-returnc="' + c.id + '">Оформить возврат</button>' : '') +
        '</td></tr>').join('') +
      '</tbody></table></div></div>';

    body.querySelectorAll('[data-approve]').forEach(b => b.onclick = async () => {
      try { await API.post('/api/issuances/' + b.dataset.approve + '/approve', {}); APP.render(); }
      catch (e) { alert(e.message); }
    });
    body.querySelectorAll('[data-issue]').forEach(b => b.onclick = () => STAFF.issueModal(Number(b.dataset.issue)));
    body.querySelectorAll('[data-extendc]').forEach(b => b.onclick = async () => {
      try { await API.post('/api/contracts/' + b.dataset.extendc + '/extend', {}); APP.render(); }
      catch (e) { alert(e.message); }
    });
    body.querySelectorAll('[data-returnc]').forEach(b => b.onclick = () => STAFF.returnModal(Number(b.dataset.returnc)));
  },

  issueModal(contractId) {
    MODAL.open('Оформление выдачи', `
      <form id="issueF">
        <label>Дата выдачи</label><input name="issue_date" type="date" value="${new Date().toISOString().slice(0, 10)}">
        <label>Состояние при выдаче</label>
        <select name="condition_on_issue"><option>Исправен</option><option>Требует ремонта</option></select>
        <div class="checkbox-line"><input type="checkbox" name="safety_instructed" id="si" checked>
          <label for="si" style="margin:0">Инструктаж по правилам эксплуатации проведён</label></div>
        <label>Примечания</label><textarea name="notes" rows="2"></textarea>
        <div class="actions"><button class="btn">Оформить выдачу</button></div>
      </form>`);
    document.getElementById('issueF').onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      v.safety_instructed = document.getElementById('si').checked;
      try { await API.post('/api/issuances/' + contractId + '/issue', v); MODAL.close(); APP.render(); }
      catch (err) { alert(err.message); }
    };
  },

  returnModal(contractId) {
    MODAL.open('Оформление возврата', `
      <form id="retF">
        <label>Дата возврата</label><input name="return_date" type="date" value="${new Date().toISOString().slice(0, 10)}">
        <label>Состояние при возврате</label>
        <select name="condition_on_return"><option>Исправен</option><option>Поврежден</option><option>Непригоден</option></select>
        <label>Описание повреждений</label><textarea name="damages_description" rows="2"></textarea>
        <div class="checkbox-line"><input type="checkbox" name="needs_repair" id="nr">
          <label for="nr" style="margin:0">Требует ремонта</label></div>
        <div class="actions"><button class="btn">Оформить возврат</button></div>
      </form>`);
    document.getElementById('retF').onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      v.needs_repair = document.getElementById('nr').checked;
      try { await API.post('/api/returns/' + contractId, v); MODAL.close(); APP.render(); }
      catch (err) { alert(err.message); }
    };
  },

  async renderReturns(body) {
    const contracts = await API.get('/api/contracts');
    const closed = contracts.filter(c => c.status === 'Закрыт');
    body.innerHTML = '<div class="panel"><h2>Журнал возвратов</h2>' + (closed.length
      ? '<div class="table-wrap"><table><thead><tr><th>Договор</th><th>Получатель</th><th>Предмет</th><th>Срок</th></tr></thead><tbody>' +
        closed.map(c => '<tr><td>' + c.contract_number + '</td><td>' + (c.recipients ? c.recipients.full_name : '') + '</td>' +
          '<td>' + (c.items ? c.items.name : '') + '</td><td>' + c.start_date + ' — ' + (c.extended_to || c.end_date) + '</td></tr>').join('') +
        '</tbody></table></div>'
      : '<p class="muted">Закрытых договоров нет.</p>') + '</div>';
  },

  // ---- Списания ----
  async renderWriteoffs(body) {
    const [items, writeoffs] = await Promise.all([
      API.get('/api/items?orderBy=name'),
      API.get('/api/writeoffs')
    ]);
    const candidates = items.filter(i => i.condition === 'Требует ремонта' || i.condition === 'Списан' || i.status === 'Требует ремонта');
    body.innerHTML = '<div class="panel"><h2>Списание предметов</h2>' +
      '<form id="woffF"><div class="form-row">' +
      '<div><label>Предмет</label><select name="item_id" required>' +
      candidates.map(i => '<option value="' + i.id + '">' + i.name + ' (инв. № ' + i.inventory_number + ')</option>').join('') +
      '</select></div>' +
      '<div><label>Дата</label><input name="write_off_date" type="date" value="' + new Date().toISOString().slice(0, 10) + '"></div>' +
      '<div><label>Номер акта *</label><input name="act_number" required placeholder="АС-2026-001"></div>' +
      '<div><label>Ответственный</label><input name="responsible_person"></div>' +
      '</div><label>Причина *</label><textarea name="reason" required rows="2"></textarea>' +
      '<div class="actions"><button class="btn">Списать</button></div></form>' +
      '<h2>Журнал списаний</h2>' + (writeoffs.length
        ? '<div class="table-wrap"><table><thead><tr><th>Акт</th><th>Дата</th><th>Предмет</th><th>Причина</th><th>Формы</th></tr></thead><tbody>' +
          writeoffs.map(w => '<tr><td>' + w.act_number + '</td><td>' + w.write_off_date + '</td>' +
            '<td>' + (w.items ? w.items.name : '') + '</td><td>' + w.reason + '</td>' +
            '<td>' + PRINT.buttons('writeoffs', w.id, ['writeoff']) + '</td></tr>').join('') +
          '</tbody></table></div>'
        : '<p class="muted">Списаний нет.</p>') + '</div>';

    document.getElementById('woffF').onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      try { await API.post('/api/writeoffs', v); APP.render(); }
      catch (err) { alert(err.message); }
    };
  }
};
