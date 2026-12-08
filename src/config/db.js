// Фасад над Supabase: единая точка доступа к БД с сервисным ключом.
// RLS на всех таблицах запрещает прямой доступ anon/authenticated,
// сервер работает под service_role и сам проверяет права.
const { createClient } = require('@supabase/supabase-js');

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  throw new Error('SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured');
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false }
});

module.exports = { supabase };
