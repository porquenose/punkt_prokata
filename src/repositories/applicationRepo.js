// Запросы к applications, application_documents, application_categories, decisions, application_status_history
const { supabase } = require('../config/db');

const applicationRepo = {
  list: async (filters = {}) => {
    let q = supabase.from('applications').select('*, items(name, inventory_number), recipients(full_name, user_id)');
    if (filters.status) q = q.eq('status', filters.status);
    if (filters.recipient_id) q = q.eq('recipient_id', filters.recipient_id);
    if (filters.dateFrom) q = q.gte('created_at', filters.dateFrom);
    if (filters.dateTo) q = q.lte('created_at', filters.dateTo);
    q = q.order('id', { ascending: false });
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  getById: async (id) => {
    const { data, error } = await supabase
      .from('applications').select('*, items(*), recipients(*)').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  create: async (values) => {
    const { data, error } = await supabase.from('applications').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  update: async (id, values) => {
    const { data, error } = await supabase.from('applications').update(values).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  remove: async (id) => {
    const { error } = await supabase.from('applications').delete().eq('id', id);
    if (error) throw error;
  },
  countByYear: async (year) => {
    const { count, error } = await supabase.from('applications')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', year + '-01-01').lte('created_at', year + '-12-31');
    if (error) throw error;
    return count || 0;
  },
  // Документы
  getDocuments: async (applicationId) => {
    const { data, error } = await supabase.from('application_documents')
      .select('*').eq('application_id', applicationId).order('id');
    if (error) throw error;
    return data || [];
  },
  replaceDocuments: async (applicationId, docs) => {
    await supabase.from('application_documents').delete().eq('application_id', applicationId);
    if (docs && docs.length) {
      const rows = docs.map(d => ({ ...d, application_id: applicationId }));
      const { error } = await supabase.from('application_documents').insert(rows);
      if (error) throw error;
    }
  },
  updateDocument: async (id, values) => {
    const { data, error } = await supabase.from('application_documents').update(values).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  getDocumentById: async (id) => {
    const { data, error } = await supabase.from('application_documents').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  // Категории заявления
  setCategories: async (applicationId, categoryIds) => {
    await supabase.from('application_categories').delete().eq('application_id', applicationId);
    if (categoryIds && categoryIds.length) {
      const rows = categoryIds.map(cid => ({ application_id: applicationId, category_id: cid }));
      const { error } = await supabase.from('application_categories').insert(rows);
      if (error) throw error;
    }
  },
  getCategories: async (applicationId) => {
    const { data, error } = await supabase
      .from('application_categories').select('category_id, family_categories(code, title)')
      .eq('application_id', applicationId);
    if (error) throw error;
    return data || [];
  },
  // Решения
  createDecision: async (values) => {
    const { data, error } = await supabase.from('decisions').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  getDecisionByApplication: async (applicationId) => {
    const { data, error } = await supabase.from('decisions')
      .select('*').eq('application_id', applicationId).order('id', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  },
  // История статусов
  addHistory: async (values) => {
    const { error } = await supabase.from('application_status_history').insert(values);
    if (error) throw error;
  },
  getHistory: async (applicationId) => {
    const { data, error } = await supabase.from('application_status_history')
      .select('*').eq('application_id', applicationId).order('changed_at', { ascending: true });
    if (error) throw error;
    return data || [];
  }
};

module.exports = { applicationRepo };
