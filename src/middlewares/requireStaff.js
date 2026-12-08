// Проверка роли сотрудника
module.exports = function requireStaff(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Требуется авторизация' });
  if (req.user.role !== 'staff') return res.status(403).json({ error: 'Доступ только для сотрудников' });
  next();
};
