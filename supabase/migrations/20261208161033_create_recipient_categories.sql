/*
# Таблица recipient_categories (связь получатель — категория семьи)

1. Новая таблица
   - recipient_categories: составной PK (recipient_id, category_id),
     подтверждение категории сотрудником (confirmed_at).
2. Безопасность
   - RLS включён, полный CRUD для anon/authenticated согласно структуре БД.
*/

CREATE TABLE IF NOT EXISTS recipient_categories (
  recipient_id int NOT NULL REFERENCES recipients(id) ON DELETE CASCADE,
  category_id int NOT NULL REFERENCES family_categories(id) ON DELETE CASCADE,
  confirmed_at timestamptz,
  PRIMARY KEY (recipient_id, category_id)
);

ALTER TABLE recipient_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS public_select_recipient_categories ON recipient_categories;
CREATE POLICY public_select_recipient_categories ON recipient_categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS public_insert_recipient_categories ON recipient_categories;
CREATE POLICY public_insert_recipient_categories ON recipient_categories FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS public_update_recipient_categories ON recipient_categories;
CREATE POLICY public_update_recipient_categories ON recipient_categories FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS public_delete_recipient_categories ON recipient_categories;
CREATE POLICY public_delete_recipient_categories ON recipient_categories FOR DELETE TO anon, authenticated USING (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON recipient_categories TO anon, authenticated;
