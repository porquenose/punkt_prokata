// Проверка сессии: ожидает заголовок Authorization: Bearer <token>.
// Токен — подписанная строка userId:timestamp (HMAC через JWT_SECRET).
const crypto = require('crypto');
const { supabase } = require('../config/db');

function sign(payload) {
  return crypto.createHmac('sha256', process.env.JWT_SECRET || 'dev-secret').update(payload).digest('hex');
}

function createToken(userId) {
  const payload = userId + ':' + Date.now();
  return payload + ':' + sign(payload);
}

function verifyToken(token) {
  if (!token) return null;
  const parts = token.split(':');
  if (parts.length !== 3) return null;
  const payload = parts[0] + ':' + parts[1];
  const expected = sign(payload);
  const a = Buffer.from(parts[2]);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  const userId = parseInt(parts[0], 10);
  return Number.isFinite(userId) ? userId : null;
}

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const userId = verifyToken(token);
    if (!userId) return res.status(401).json({ error: 'Требуется авторизация' });
    const { data: user, error } = await supabase
      .from('users').select('id, login, role').eq('id', userId).maybeSingle();
    if (error || !user) return res.status(401).json({ error: 'Сессия недействительна' });
    req.user = user;
    next();
  } catch (e) {
    next(e);
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const userId = verifyToken(token);
    if (userId) {
      const { data: user } = await supabase
        .from('users').select('id, login, role').eq('id', userId).maybeSingle();
      if (user) req.user = user;
    }
    next();
  } catch (e) {
    next(e);
  }
}

module.exports = { requireAuth, optionalAuth, createToken };
