// Запросы к таблице items
const { supabase } = require('../config/db');

const itemRepo = {
  list: async (filters = {}) => {
    let q = supabase.from('items').select('*');
    if (filters.category) q = q.eq('category', filters.category);
    if (filters.status) q = q.eq('status', filters.status);
    if (filters.condition) q = q.eq('condition', filters.condition);
    if (filters.search) q = q.ilike('name', '%' + filters.search + '%');
    if (filters.orderBy) q = q.order(filters.orderBy, { ascending: !!filters.asc });
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  getById: async (id) => {
    const { data, error } = await supabase.from('items').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  create: async (values) => {
    const { data, error } = await supabase.from('items').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  update: async (id, values) => {
    const { data, error } = await supabase.from('items').update(values).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  remove: async (id) => {
    const { error } = await supabase.from('items').delete().eq('id', id);
    if (error) throw error;
  }
};

module.exports = { itemRepo };
