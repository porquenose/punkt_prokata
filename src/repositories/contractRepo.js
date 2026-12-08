// Запросы к contracts, issuances, returns
const { supabase } = require('../config/db');

const contractRepo = {
  list: async (filters = {}) => {
    let q = supabase.from('contracts').select('*, recipients(*), items(*), applications(app_number)');
    if (filters.status) q = q.eq('status', filters.status);
    if (filters.recipient_id) q = q.eq('recipient_id', filters.recipient_id);
    q = q.order('id', { ascending: false });
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  },
  getById: async (id) => {
    const { data, error } = await supabase
      .from('contracts').select('*, recipients(*), items(*), applications(*)').eq('id', id).maybeSingle();
    if (error) throw error;
    return data;
  },
  getByApplication: async (applicationId) => {
    const { data, error } = await supabase.from('contracts')
      .select('*').eq('application_id', applicationId).order('id', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  },
  create: async (values) => {
    const { data, error } = await supabase.from('contracts').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  update: async (id, values) => {
    const { data, error } = await supabase.from('contracts').update(values).eq('id', id).select('*').single();
    if (error) throw error;
    return data;
  },
  countByYear: async (year) => {
    const { count, error } = await supabase.from('contracts')
      .select('id', { count: 'exact', head: true })
      .gte('conclusion_date', year + '-01-01').lte('conclusion_date', year + '-12-31');
    if (error) throw error;
    return count || 0;
  },
  // Выдачи
  createIssuance: async (values) => {
    const { data, error } = await supabase.from('issuances').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  getIssuanceByContract: async (contractId) => {
    const { data, error } = await supabase.from('issuances')
      .select('*').eq('contract_id', contractId).order('id', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  },
  listIssuances: async () => {
    const { data, error } = await supabase.from('issuances').select('*, contracts(contract_number, item_id, recipient_id, recipients(full_name))');
    if (error) throw error;
    return data || [];
  },
  // Возвраты
  createReturn: async (values) => {
    const { data, error } = await supabase.from('returns').insert(values).select('*').single();
    if (error) throw error;
    return data;
  },
  getReturnByContract: async (contractId) => {
    const { data, error } = await supabase.from('returns')
      .select('*').eq('contract_id', contractId).order('id', { ascending: false }).limit(1).maybeSingle();
    if (error) throw error;
    return data;
  },
  listReturns: async () => {
    const { data, error } = await supabase.from('returns').select('*, contracts(contract_number, item_id, recipient_id, recipients(full_name))');
    if (error) throw error;
    return data || [];
  }
};

module.exports = { contractRepo };
