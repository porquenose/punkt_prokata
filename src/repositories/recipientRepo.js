// Запросы к таблицам recipients / recipient_categories
const { supabase } = require('../config/db');

const recipientRepo = {
  findByUserId: async (userId) => {
    const { data, error } = await supabase.from('recipients').select('*').eq('user_id', userId).maybeSingle();
    if (error) throw error;
    return data;
  },
  findById: async (id) => {
    const { data, error } = await supabase.from('recipients').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  create: async (values) => {
    const { data, error } = await supabase.from('recipients').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  update: async (id, values) => {
    const { data, error } = await supabase.from('recipients').update(values).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  setCategories: async (recipientId, categoryIds) => {
    await supabase.from('recipient_categories').delete().eq('recipient_id', recipientId);
    if (categoryIds && categoryIds.length) {
      const rows = categoryIds.map(cid => ({ recipient_id: recipientId, category_id: cid, confirmed_at: null }));
      const { error } = await supabase.from('recipient_categories').insert(rows);
      if (error) throw error;
    }
  },
  getCategories: async (recipientId) => {
    const { data, error } = await supabase
      .from('recipient_categories').select('category_id, confirmed_at, family_categories(title, code)')
      .eq('recipient_id', recipientId);
    if (error) throw error;
    return data || [];
  }
};

module.exports = { recipientRepo };
