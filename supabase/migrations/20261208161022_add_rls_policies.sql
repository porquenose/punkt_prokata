/*
# Политики доступа (RLS) согласно структуре БД пункта проката

1. Назначение
   - Файл структуры БД предписывает политики public_* для anon и authenticated.
   - Ролевой контроль (клиент/сотрудник) выполняет серверный API.
   - Таблица recipient_categories ещё не создана (добавляется отдельной
     миграцией) — политики для неё будут применены при её создании.

2. Безопасность
   - RLS остаётся включённым на всех таблицах.
*/

DO $$ DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['items','recipients','children','applications','application_documents','contracts','issuances','returns','write_offs','notifications']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS public_select_%s ON %I', t, t);
    EXECUTE format('DROP POLICY IF EXISTS public_insert_%s ON %I', t, t);
    EXECUTE format('DROP POLICY IF EXISTS public_update_%s ON %I', t, t);
    EXECUTE format('DROP POLICY IF EXISTS public_delete_%s ON %I', t, t);
    EXECUTE format('CREATE POLICY public_select_%s ON %I FOR SELECT TO anon, authenticated USING (true)', t, t);
    EXECUTE format('CREATE POLICY public_insert_%s ON %I FOR INSERT TO anon, authenticated WITH CHECK (true)', t, t);
    EXECUTE format('CREATE POLICY public_update_%s ON %I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true)', t, t);
    EXECUTE format('CREATE POLICY public_delete_%s ON %I FOR DELETE TO anon, authenticated USING (true)', t, t);
  END LOOP;
END $$;

DROP POLICY IF EXISTS public_select_family_categories ON family_categories;
CREATE POLICY public_select_family_categories ON family_categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS public_select_documents_catalog ON documents_catalog;
CREATE POLICY public_select_documents_catalog ON documents_catalog FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS allow_all_users ON users;
CREATE POLICY allow_all_users ON users TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS public_select_staff ON staff;
CREATE POLICY public_select_staff ON staff FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS public_select_decisions ON decisions;
CREATE POLICY public_select_decisions ON decisions FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS public_insert_decisions ON decisions;
CREATE POLICY public_insert_decisions ON decisions FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS public_select_history ON application_status_history;
CREATE POLICY public_select_history ON application_status_history FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS public_insert_history ON application_status_history;
CREATE POLICY public_insert_history ON application_status_history FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS public_select_application_categories ON application_categories;
CREATE POLICY public_select_application_categories ON application_categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS public_insert_application_categories ON application_categories;
CREATE POLICY public_insert_application_categories ON application_categories FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS public_delete_application_categories ON application_categories;
CREATE POLICY public_delete_application_categories ON application_categories FOR DELETE TO anon, authenticated USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;
