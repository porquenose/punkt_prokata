// Точка входа: вкладки, инициализация
const APP = {
  tabs: [
    { id: 'catalog', title: 'Каталог предметов', show: () => true },
    { id: 'account', title: 'Личный кабинет', show: () => !!AUTH.user && AUTH.user.role === 'client' },
    { id: 'applications', title: 'Заявления', show: () => !!AUTH.user && AUTH.user.role === 'client' },
    { id: 'contracts', title: 'Договоры', show: () => !!AUTH.user && AUTH.user.role === 'client' },
    { id: 'staff', title: 'АРМ сотрудника', show: () => !!AUTH.user && AUTH.user.role === 'staff' },
    { id: 'reports', title: 'Отчёты', show: () => !!AUTH.user && AUTH.user.role === 'staff' }
  ],
  current: 'catalog',

  availableTabs() { return APP.tabs.filter(t => t.show()); },

  async init() {
    await AUTH.restore();
    const tabsEl = document.getElementById('tabs');
    tabsEl.onclick = (e) => {
      const btn = e.target.closest('button[data-tab]');
      if (btn) { APP.current = btn.dataset.tab; APP.render(); }
    };
    APP.render();
  },

  render() {
    AUTH.renderAuthBox();
    const tabs = APP.availableTabs();
    if (!tabs.find(t => t.id === APP.current)) APP.current = tabs[0].id;
    document.getElementById('tabs').innerHTML = tabs
      .map(t => '<button data-tab="' + t.id + '" class="' + (t.id === APP.current ? 'active' : '') + '">' + t.title + '</button>')
      .join('');
    const title = tabs.find(t => t.id === APP.current).title;
    document.getElementById('pageTitle').textContent = title;
    const main = document.getElementById('main');

    switch (APP.current) {
      case 'catalog': return CLIENT.renderCatalog(main);
      case 'account': return CLIENT.renderAccount(main);
      case 'applications': return CLIENT.renderApplications(main);
      case 'contracts': return CLIENT.renderContracts(main);
      case 'staff': return STAFF.render(main);
      case 'reports': return REPORTS.render(main);
    }
  }
};

document.addEventListener('DOMContentLoaded', APP.init);
