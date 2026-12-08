// Бизнес-логика авторизации и профилей
const bcrypt = require('bcryptjs');
const { userRepo } = require('../repositories/userRepo');
const { recipientRepo } = require('../repositories/recipientRepo');
const { createToken } = require('../middlewares/requireAuth');

const authService = {
  async login(login, password) {
    const user = await userRepo.findByLogin(login);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      const e = new Error('Неверный логин или пароль');
      e.status = 401;
      throw e;
    }
    const profile = user.role === 'staff' ? await userRepo.getStaffProfile(user.id) : await recipientRepo.findByUserId(user.id);
    return {
      token: createToken(user.id),
      user: { id: user.id, login: user.login, role: user.role },
      profile
    };
  },

  async register({ login, password, full_name }) {
    if (!login || !password || !full_name) {
      const e = new Error('Логин, пароль и ФИО обязательны');
      e.status = 400;
      throw e;
    }
    if (password.length < 6) {
      const e = new Error('Пароль должен содержать не менее 6 символов');
      e.status = 400;
      throw e;
    }
    const exists = await userRepo.findByLogin(login);
    if (exists) {
      const e = new Error('Пользователь с таким логином уже зарегистрирован');
      e.status = 409;
      throw e;
    }
    const user = await userRepo.create({ login, password_hash: bcrypt.hashSync(password, 10), role: 'client' });
    const recipient = await recipientRepo.create({ full_name, user_id: user.id });
    return { token: createToken(user.id), user, profile: recipient };
  },

  async getProfile(user) {
    if (user.role === 'staff') {
      return { user, profile: await userRepo.getStaffProfile(user.id) };
    }
    return { user, profile: await recipientRepo.findByUserId(user.id) };
  },

  // Профиль клиента: создание при первом обращении, обновление при наличии
  async updateProfile(userId, values) {
    const existing = await recipientRepo.findByUserId(userId);
    const allowed = ['full_name','birth_date','passport_series','passport_number','passport_issued_by',
      'registration_address','residence_address','phone','email','family_category'];
    const clean = {};
    for (const k of allowed) if (k in values) clean[k] = values[k];
    if (!existing) {
      const e = new Error('Профиль не найден');
      e.status = 404;
      throw e;
    }
    return recipientRepo.update(existing.id, clean);
  }
};

module.exports = { authService };
