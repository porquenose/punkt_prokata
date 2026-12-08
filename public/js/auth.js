// Вход/регистрация, отрисовка шапки
const AUTH = {
  user: null,
  profile: null,

  restore: async () => {
    if (!API.token) return null;
    try {
      const me = await API.get('/api/auth/me');
      AUTH.user = me.user;
      AUTH.profile = me.profile;
      return me.user;
    } catch (e) {
      AUTH.logout(true);
      return null;
    }
  },

  logout: (silent) => {
    API.token = null;
    localStorage.removeItem('token');
    AUTH.user = null;
    AUTH.profile = null;
    if (!silent) APP.render();
  },

  login: async (login, password) => {
    const r = await API.post('/api/auth/login', { login, password });
    API.token = r.token;
    localStorage.setItem('token', r.token);
    AUTH.user = r.user;
    AUTH.profile = r.profile;
  },

  register: async (login, password, full_name) => {
    const r = await API.post('/api/auth/register', { login, password, full_name });
    API.token = r.token;
    localStorage.setItem('token', r.token);
    AUTH.user = r.user;
    AUTH.profile = r.profile;
  },

  // Верхняя кнопка шапки: вход или приветствие
  renderAuthBox() {
    const box = document.getElementById('authBox');
    if (AUTH.user) {
      const name = AUTH.profile ? (AUTH.profile.full_name || AUTH.user.login) : AUTH.user.login;
      box.innerHTML = '<span>Здравствуйте, ' + name + '</span> <button class="btn secondary small" id="logoutBtn">Выйти</button>';
      document.getElementById('logoutBtn').onclick = () => AUTH.logout();
    } else {
      box.innerHTML = '<button class="btn small" id="loginBtn">Войти / Регистрация</button>';
      document.getElementById('loginBtn').onclick = AUTH.showLoginModal;
    }
  },

  showLoginModal() {
    MODAL.open('Вход / Регистрация', `
      <form id="loginForm">
        <label>Логин</label><input name="login" required>
        <label>Пароль</label><input name="password" type="password" required>
        <label>ФИО (только при регистрации)</label><input name="full_name">
        <div class="notice err" id="loginErr" style="display:none"></div>
        <div class="actions">
          <button type="submit" class="btn">Войти</button>
          <button type="button" class="btn secondary" id="regBtn">Зарегистрироваться</button>
        </div>
      </form>
    `);
    document.getElementById('loginForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      try {
        await AUTH.login(f.get('login'), f.get('password'));
        MODAL.close();
        APP.render();
      } catch (err) { AUTH.showErr(err.message); }
    };
    document.getElementById('regBtn').onclick = async () => {
      const f = new FormData(document.getElementById('loginForm'));
      try {
        if (!f.get('full_name')) return AUTH.showErr('Введите ФИО для регистрации');
        await AUTH.register(f.get('login'), f.get('password'), f.get('full_name'));
        MODAL.close();
        APP.render();
      } catch (err) { AUTH.showErr(err.message); }
    };
  },

  showErr(msg) {
    const el = document.getElementById('loginErr');
    el.textContent = msg;
    el.style.display = 'block';
  }
};

// Простые модальные окна
const MODAL = {
  open(title, html) {
    const root = document.getElementById('modalRoot');
    root.innerHTML = '<div class="modal-overlay" id="modalOverlay"><div class="modal"><h2>' + title + '</h2><div class="modal-body">' + html + '</div></div></div>';
    document.getElementById('modalOverlay').onclick = (e) => { if (e.target.id === 'modalOverlay') MODAL.close(); };
  },
  close() { document.getElementById('modalRoot').innerHTML = ''; }
};
