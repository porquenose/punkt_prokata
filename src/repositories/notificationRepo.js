// Запросы к notifications и справочникам
const { supabase } = require('../config/db');

const notificationRepo = {
  create: async (values) => {
    const { data, error } = await supabase.from('notifications').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  listByRecipient: async (recipientId) => {
    const { data, error } = await supabase.from('notifications')
      .select('*').eq('recipient_id', recipientId).order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },
  markRead: async (ids) => {
    const { error } = await supabase.from('notifications').update({ is_read: true }).in('id', ids);
    if (error) throw error;
  },
  // Справочники
  listFamilyCategories: async () => {
    const { data, error } = await supabase.from('family_categories').select('*').eq('is_active', true).order('id');
    if (error) throw error;
    return data || [];
  },
  listDocumentsCatalog: async () => {
    const { data, error } = await supabase.from('documents_catalog').select('*').eq('is_active', true).order('id');
    if (error) throw error;
    return data || [];
  }
};

module.exports = { notificationRepo };
