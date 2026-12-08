// Запросы к таблицам users / staff
const { supabase } = require('../config/db');

const userRepo = {
  findByLogin: async (login) => {
    const { data, error } = await supabase.from('users').select('*').eq('login', login).maybeSingle();
    if (error) throw error;
    return data;
  },
  findById: async (id) => {
    const { data, error } = await supabase.from('users').select('id, login, role, created_at').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  create: async ({ login, password_hash, role }) => {
    const { data, error } = await supabase
      .from('users').insert({ login, password_hash, role }).select('id, login, role').single();
    if (error) throw error;
    return data;
  },
  getStaffProfile: async (userId) => {
    const { data, error } = await supabase.from('staff').select('*').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data;
  }
};

module.exports = { userRepo };
