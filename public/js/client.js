// Каталог, личный кабинет, заявления, договоры клиента
const CLIENT = {
  filters: { search: '', category: '', sort: 'name' },

  // ---- Каталог ----
  async renderCatalog(main) {
    main.innerHTML = '<div class="panel"><div id="catalogFilters">' +
      '<div class="form-row">' +
      '<div><label>Поиск по названию</label><input id="fSearch" value="' + CLIENT.filters.search + '"></div>' +
      '<div><label>Категория</label><select id="fCat"><option value="">Все категории</option></select></div>' +
      '</div></div><div id="catalogBody" class="muted">Загрузка…</div></div>';

    const [items, cats] = await Promise.all([
      API.get('/api/items?search=' + encodeURIComponent(CLIENT.filters.search) +
        '&category=' + encodeURIComponent(CLIENT.filters.category) +
        '&orderBy=' + CLIENT.filters.sort),
      API.get('/api/notifications/catalog/family-categories')
    ]);

    const catSel = document.getElementById('fCat');
    cats.forEach(c => {
      const o = document.createElement('option');
      o.value = c.title; o.textContent = c.title;
      if (c.title === CLIENT.filters.category) o.selected = true;
      catSel.appendChild(o);
    });
    catSel.onchange = () => { CLIENT.filters.category = catSel.value; CLIENT.renderCatalog(main); };
    document.getElementById('fSearch').onchange = (e) => { CLIENT.filters.search = e.target.value; CLIENT.renderCatalog(main); };

    const body = document.getElementById('catalogBody');
    if (!items.length) { body.innerHTML = '<p class="muted">Предметы не найдены.</p>'; return; }
    body.innerHTML = '<div class="grid-cards">' + items.map(i =>
      '<div class="card"><strong>' + i.name + '</strong>' +
      '<span class="muted">' + i.category + ' · инв. № ' + i.inventory_number + '</span>' +
      (i.characteristics ? '<span class="muted">' + i.characteristics + '</span>' : '') +
      '<span class="badge ok">В наличии</span>' +
      (AUTH.user && AUTH.user.role === 'client'
        ? '<button class="btn small" data-apply="' + i.id + '">Подать заявление</button>'
        : '<span class="muted">Войдите, чтобы подать заявление</span>') +
      '</div>').join('') + '</div>';

    body.querySelectorAll('[data-apply]').forEach(b => b.onclick = () => CLIENT.openApplicationForm(Number(b.dataset.apply)));
  },

  // ---- Личный кабинет ----
  async renderAccount(main) {
    main.innerHTML = '<div class="panel"><h2>Личные данные</h2><div id="profileForm" class="muted">Загрузка…</div></div>' +
      '<div class="panel"><h2>Дети</h2><div id="childrenBody" class="muted">Загрузка…</div></div>' +
      '<div class="panel"><h2>Уведомления</h2><div id="notifBody" class="muted">Загрузка…</div></div>';

    const [me, cats] = await Promise.all([
      API.get('/api/auth/me'),
      API.get('/api/notifications/catalog/family-categories')
    ]);
    const p = me.profile || {};

    document.getElementById('profileForm').innerHTML = `
      <form id="profF">
        <div class="form-row">
          <div><label>ФИО *</label><input name="full_name" required value="${p.full_name || ''}"></div>
          <div><label>Дата рождения</label><input name="birth_date" type="date" value="${p.birth_date || ''}"></div>
          <div><label>Паспорт: серия</label><input name="passport_series" value="${p.passport_series || ''}"></div>
          <div><label>Паспорт: номер</label><input name="passport_number" value="${p.passport_number || ''}"></div>
        </div>
        <label>Кем выдан паспорт</label><textarea name="passport_issued_by" rows="2">${p.passport_issued_by || ''}</textarea>
        <div class="form-row">
          <div><label>Адрес регистрации</label><textarea name="registration_address" rows="2">${p.registration_address || ''}</textarea></div>
          <div><label>Адрес проживания</label><textarea name="residence_address" rows="2">${p.residence_address || ''}</textarea></div>
          <div><label>Телефон</label><input name="phone" value="${p.phone || ''}"></div>
          <div><label>E-mail</label><input name="email" type="email" value="${p.email || ''}"></div>
        </div>
        <label>Категория семьи</label>
        <select name="family_category">
          <option value="">— выберите —</option>
          ${cats.map(c => '<option value="' + c.title + '"' + (p.family_category === c.title ? ' selected' : '') + '>' + c.title + '</option>').join('')}
        </select>
        <div class="notice ok" id="profOk" style="display:none">Профиль сохранён</div>
        <div class="actions"><button class="btn">Сохранить</button></div>
      </form>`;
    document.getElementById('profF').onsubmit = async (e) => {
      e.preventDefault();
      const values = Object.fromEntries(new FormData(e.target));
      try {
        await API.put('/api/auth/profile', values);
        document.getElementById('profOk').style.display = 'block';
        AUTH.profile = { ...AUTH.profile, ...values };
        AUTH.renderAuthBox();
      } catch (err) { alert(err.message); }
    };

    CLIENT.renderChildren();
    CLIENT.renderNotifications();
  },

  async renderChildren() {
    const body = document.getElementById('childrenBody');
    const children = await API.get('/api/auth/children');
    body.innerHTML = (children.length
      ? '<table><thead><tr><th>ФИО</th><th>Дата рождения</th><th>Возраст</th><th></th></tr></thead><tbody>' +
        children.map(c => '<tr><td>' + c.full_name + '</td><td>' + c.birth_date + '</td><td>' +
          (c.age < 1 ? Math.floor(c.age * 12) + ' мес.' : c.age + ' г.') + '</td>' +
          '<td><button class="btn small danger" data-del="' + c.id + '">Удалить</button></td></tr>').join('') +
        '</tbody></table>'
      : '<p class="muted">Дети не добавлены.</p>') +
      `
      <form id="childF" style="margin-top:14px">
        <div class="form-row">
          <div><label>ФИО ребёнка *</label><input name="full_name" required></div>
          <div><label>Дата рождения *</label><input name="birth_date" type="date" required></div>
        </div>
        <div class="actions"><button class="btn secondary">Добавить ребёнка</button></div>
      </form>`;
    body.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      await API.delete('/api/auth/children/' + b.dataset.del);
      CLIENT.renderChildren();
    });
    document.getElementById('childF').onsubmit = async (e) => {
      e.preventDefault();
      const v = Object.fromEntries(new FormData(e.target));
      try { await API.post('/api/auth/children', v); CLIENT.renderChildren(); }
      catch (err) { alert(err.message); }
    };
  },

  async renderNotifications() {
    const body = document.getElementById('notifBody');
    const list = await API.get('/api/notifications');
    body.innerHTML = list.length
      ? list.map(n => '<div class="notice ' + (n.is_read ? '' : 'ok') + '">' + n.message + ' <span class="muted">(' + (n.created_at || '') + ')</span></div>').join('')
      : '<p class="muted">Уведомлений нет.</p>';
    const unread = list.filter(n => !n.is_read).map(n => n.id);
    if (unread.length) API.post('/api/notifications/mark-read', { ids: unread });
  },

  // ---- Заявления ----
  async renderApplications(main) {
    main.innerHTML = '<div class="panel"><h2>Мои заявления</h2><div id="appsBody" class="muted">Загрузка…</div></div>';
    const apps = await API.get('/api/applications');
    const body = document.getElementById('appsBody');
    if (!apps.length) { body.innerHTML = '<p class="muted">Заявлений нет. Подайте заявление из каталога.</p>'; return; }

    const STEPS = ['Черновик', 'Подано', 'На рассмотрении', 'Принято'];
    body.innerHTML = apps.map(a => {
      const idx = STEPS.indexOf(a.status);
      const rejected = a.status === 'Отклонено';
      const scale = '<div class="status-scale">' + STEPS.map((s, i) =>
        '<div class="status-step' + (rejected && i === 3 ? ' rejected' : (idx >= i ? ' done' : '')) + '">' + s + '</div>').join('') +
        (rejected ? '<div class="status-step rejected">Отклонено</div>' : '') + '</div>';
      return '<div class="panel">' +
        '<h3>' + (a.app_number || 'Черновик № ' + a.id) + ' · ' + (a.items ? a.items.name : '—') + '</h3>' +
        '<span class="badge ' + (a.status === 'Принято' ? 'ok' : rejected ? 'err' : 'info') + '">' + a.status + '</span>' +
        scale +
        (a.deadline_date ? '<p class="muted">Срок рассмотрения: ' + a.deadline_date + '</p>' : '') +
        (a.rejection_reason ? '<div class="notice err">Основание отказа: ' + a.rejection_reason + '</div>' : '') +
        '<h3>Документы заявления</h3>' +
        (a.documents || []).map(d => '<div>' + d.doc_title + ' — <span class="badge ' +
          (d.verification_status === 'Соответствует' ? 'ok' : d.verification_status === 'Не соответствует' ? 'err' : 'warn') + '">' +
          (d.verification_status || 'На проверке') + '</span>' + (d.comment ? ' <span class="muted">' + d.comment + '</span>' : '') + '</div>').join('') +
        '<div class="actions">' +
        (a.status !== 'Черновик' ? PRINT.buttons('applications', a.id, ['application', 'contract', 'issuance_act'].filter(t =>
          t !== 'contract' || a.status === 'Принято' || a.status === 'На рассмотрении' || a.status === 'Подано' ? true : false)) : '') +
        (a.status === 'Черновик' ? '<button class="btn small secondary" data-edit="' + a.id + '">Редактировать</button> <button class="btn small danger" data-delm="' + a.id + '">Удалить</button>' : '') +
        '</div></div>';
    }).join('');

    body.querySelectorAll('[data-delm]').forEach(b => b.onclick = async () => {
      await API.delete('/api/applications/' + b.dataset.delm);
      APP.render();
    });
  },

  // ---- Форма подачи заявления ----
  async openApplicationForm(itemId) {
    const [me, cats, catalog, children] = await Promise.all([
      API.get('/api/auth/me'),
      API.get('/api/notifications/catalog/family-categories'),
      API.get('/api/applications/catalog-data'),
      API.get('/api/auth/children')
    ]);
    const p = me.profile || {};
    const item = await API.get('/api/items/' + itemId);

    MODAL.open('Заявление на предмет: ' + item.name, `
      <form id="appF">
        <label>Ребёнок *</label>
        <select name="child" required>
          <option value="">— выберите —</option>
          ${children.map(c => '<option value="' + c.birth_date + '">' + c.full_name + ' (' + c.birth_date + ')</option>').join('')}
        </select>

        <label>Категория семьи *</label>
        <select name="family_category" required>
          <option value="">— выберите —</option>
          ${cats.map(c => '<option value="' + c.id + '">' + c.title + '</option>').join('')}
        </select>

        <h3>Данные заявителя</h3>
        <div class="form-row">
          <div><label>ФИО *</label><input name="full_name" required value="${p.full_name || ''}"></div>
          <div><label>Телефон</label><input name="phone" value="${p.phone || ''}"></div>
        </div>

        <div class="checkbox-line"><input type="checkbox" name="is_representative" id="repChk">
          <label for="repChk" style="margin:0">Заявление подаёт представитель</label></div>
        <div id="repBlock" style="display:none">
          <div class="form-row">
            <div><label>Тип представителя</label>
              <select name="rep_type"><option>Законный</option><option>По доверенности</option></select></div>
            <div><label>ФИО представителя</label><input name="rep_full_name"></div>
            <div><label>Паспорт представителя</label><input name="rep_passport"></div>
            <div><label>Телефон представителя</label><input name="rep_phone"></div>
          </div>
          <label>Документ, подтверждающий полномочия представителя * (скан)</label>
          <input type="file" name="representative" accept=".pdf,.jpg,.jpeg,.png">
        </div>

        <h3>Документы (сканы)</h3>
        <label>Паспорт заявителя *</label><input type="file" name="passport" accept=".pdf,.jpg,.jpeg,.png">
        <label>Свидетельство о рождении ребёнка *</label><input type="file" name="birth_certificate" accept=".pdf,.jpg,.jpeg,.png">

        <h3>Дополнительные документы (по собственной инициативе)</h3>
        <p class="muted">Дополнительные документы сокращают срок рассмотрения до 1 рабочего дня (без них — 2 рабочих дня).</p>
        ${catalog.documents_catalog.filter(d => !d.requires_representative).map(d =>
          '<div class="checkbox-line"><input type="checkbox" name="opt_doc" value="' + d.id + '" id="opt' + d.id + '">' +
          '<label for="opt' + d.id + '" style="margin:0">' + d.title + '</label></div>').join('')}
        <label>Сканы дополнительных документов</label>
        <input type="file" name="optional" multiple accept=".pdf,.jpg,.jpeg,.png">

        <div class="checkbox-line"><input type="checkbox" name="personal_data_consent" id="pdChk" required>
          <label for="pdChk" style="margin:0">Согласие на обработку персональных данных *</label></div>
        <p><a href="/api/print/consent.pdf" target="_blank">Скачать / посмотреть стандартный файл согласия на обработку персональных данных (PDF)</a></p>

        <label>Способ получения решения *</label>
        <select name="delivery_method" required>
          <option value="">— выберите —</option>
          <option>Лично</option><option>Почтовым отправлением</option><option>По электронной почте</option>
        </select>

        <div class="notice err" id="appErr" style="display:none"></div>
        <div class="actions">
          <button type="submit" name="action" value="draft" class="btn secondary">Сохранить как черновик</button>
          <button type="submit" name="action" value="submit" class="btn">Подать заявление</button>
        </div>
      </form>`);

    document.getElementById('repChk').onchange = (e) => {
      document.getElementById('repBlock').style.display = e.target.checked ? 'block' : 'none';
    };

    document.getElementById('appF').onsubmit = async (e) => {
      e.preventDefault();
      const action = e.submitter.value;
      const form = e.target;
      const fd = new FormData(form);
      const childBirth = fd.get('child');
      const child = children.find(c => c.birth_date === childBirth);
      fd.append('action', action);
      fd.append('item_id', itemId);
      fd.append('child_full_name', child ? child.full_name : '');
      fd.append('child_birth_date', childBirth || '');
      fd.append('is_representative', document.getElementById('repChk').checked);
      fd.append('personal_data_consent', document.getElementById('pdChk').checked);
      fd.append('has_optional_docs', form.querySelectorAll('[name=opt_doc]:checked').length > 0);
      const optIds = [...form.querySelectorAll('[name=opt_doc]:checked')].map(c => c.value);
      optIds.forEach(id => fd.append('optional_doc_ids', id));
      try {
        await API.upload('/api/applications', fd);
        MODAL.close();
        APP.current = 'applications';
        APP.render();
      } catch (err) {
        const el = document.getElementById('appErr');
        el.textContent = err.message;
        el.style.display = 'block';
      }
    };
  },

  // ---- Мои договоры ----
  async renderContracts(main) {
    main.innerHTML = '<div class="panel"><h2>Мои договоры</h2><div id="contrBody" class="muted">Загрузка…</div></div>';
    const contracts = await API.get('/api/contracts');
    const body = document.getElementById('contrBody');
    if (!contracts.length) { body.innerHTML = '<p class="muted">Договоров нет.</p>'; return; }

    body.innerHTML = '<div class="table-wrap"><table><thead><tr><th>№</th><th>Предмет</th><th>Срок</th><th>Статус</th><th>Действия</th></tr></thead><tbody>' +
      contracts.map(c => '<tr>' +
        '<td>' + c.contract_number + '</td>' +
        '<td>' + (c.items ? c.items.name : '—') + '</td>' +
        '<td>' + c.start_date + ' — ' + (c.extended_to || c.end_date) + '</td>' +
        '<td><span class="badge ' + (c.status === 'Действующий' || c.status === 'Продлен доп. соглашением' ? 'ok' : 'info') + '">' + c.status + '</span></td>' +
        '<td class="actions">' +
        PRINT.buttons('contracts', c.id, ['contract', 'issuance_act', 'amendment', 'return_act']) +
        (['Действующий', 'Продлен доп. соглашением'].includes(c.status)
          ? '<button class="btn small" data-extend="' + c.id + '">Подать заявление на продление</button>'
          : '') +
        '</td></tr>').join('') + '</tbody></table></div>';

    body.querySelectorAll('[data-extend]').forEach(b => b.onclick = () => CLIENT.requestExtend(Number(b.dataset.extend)));
  },

  async requestExtend(contractId) {
    try {
      await API.post('/api/contracts/' + contractId + '/extend', {});
      alert('Заявление на продление отправлено. Сотрудник подтвердит дополнительное соглашение.');
      APP.render();
    } catch (e) { alert(e.message); }
  }
};
