// Запросы к таблице children
const { supabase } = require('../config/db');

const childRepo = {
  listByRecipient: async (recipientId) => {
    const { data, error } = await supabase.from('children').select('*').eq('recipient_id', recipientId).order('birth_date', { ascending: true });
    if (error) throw error;
    return data || [];
  },
  getById: async (id) => {
    const { data, error } = await supabase.from('children').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  create: async (values) => {
    const { data, error } = await supabase.from('children').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  update: async (id, values) => {
    const { data, error } = await supabase.from('children').update(values).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  remove: async (id) => {
    const { error } = await supabase.from('children').delete().eq('id', id);
    if (error) throw error;
  },
  // Младший из детей получателя (для проверки 2-летия)
  youngest: async (recipientId) => {
    const { data, error } = await supabase
      .from('children').select('*').eq('recipient_id', recipientId)
      .order('birth_date', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  }
};

module.exports = { childRepo };
