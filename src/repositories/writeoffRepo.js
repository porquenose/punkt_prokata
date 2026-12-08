// Запросы к таблице write_offs
const { supabase } = require('../config/db');

const writeoffRepo = {
  list: async (filters = {}) => {
    let q = supabase.from('write_offs').select('*, items(name, inventory_number, category)');
    if (filters.dateFrom) q = q.gte('write_off_date', filters.dateFrom);
    if (filters.dateTo) q = q.lte('write_off_date', filters.dateTo);
    q = q.order('write_off_date', { ascending: false });
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  create: async (values) => {
    const { data, error } = await supabase.from('write_offs').insert(values).select('*').single();
    if (error) throw error;
    return data;
  }
};

module.exports = { writeoffRepo };
