/*
# Создание схемы БД пункта проката СОГБУ «Монастырщинский КЦСОН»

1. Новые таблицы
   - users (клиенты и сотрудники, логин + пароль + роль)
   - staff (профили сотрудников, связанные с users)
   - recipients (получатели услуг / профили клиентов)
   - children (дети получателей)
   - items (предметы проката)
   - applications (заявления)
   - application_documents (сканы документов по заявлению)
   - contracts (договоры проката)
   - issuances (выдачи, журнал выдачи)
   - returns (возвраты)
   - write_offs (списания)
   - notifications (уведомления клиентов)
   - documents_catalog (справочник документов)
   - family_categories (справочник категорий семей)
   - recipient_categories (связь получатель-категория)
   - application_categories (категории в заявлении)
   - decisions (решения о предоставлении/отказе)
   - application_status_history (история статусов заявления)

2. Структура и ограничения
   - Первичные ключи: id (identity) для всех таблиц, составной PK у связок.
   - Внешние ключи между всеми связанными таблицами (ON DELETE CASCADE
     только там, где зависимые данные не имеют ценности без родителя).
   - Уникальные номера: users.login, items.inventory_number,
     applications.app_number, contracts.contract_number,
     decisions.decision_number, documents_catalog.title,
     family_categories.code, staff.user_id, recipients.user_id.

3. Безопасность
   - RLS включён на всех таблицах.
   - Доступ к данным выполняется ТОЛЬКО через собственный Express API
     с сервисным ключом (серверные проверки ролей), поэтому для anon/
     authenticated политики запрещают всё, а service_role имеет полный
     доступ (по умолчанию). Гранты выдаются service_role.
*/

-- Справочники
CREATE TABLE IF NOT EXISTS family_categories (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  code varchar UNIQUE NOT NULL,
  title varchar NOT NULL,
  description text,
  is_active bool DEFAULT true,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents_catalog (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  title varchar UNIQUE NOT NULL,
  category varchar,
  family_category varchar,
  requires_representative bool DEFAULT false,
  is_active bool DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Пользователи
CREATE TABLE IF NOT EXISTS users (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  login text UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL CHECK (role IN ('client','staff')),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staff (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  user_id bigint UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name varchar NOT NULL,
  position varchar,
  created_at timestamptz DEFAULT now()
);

-- Получатели и дети
CREATE TABLE IF NOT EXISTS recipients (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  full_name varchar NOT NULL,
  birth_date date,
  passport_series varchar,
  passport_number varchar,
  passport_issued_by text,
  registration_address text,
  residence_address text,
  phone varchar,
  email varchar,
  family_category varchar,
  user_id bigint UNIQUE REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS children (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  recipient_id int NOT NULL REFERENCES recipients(id) ON DELETE CASCADE,
  full_name varchar NOT NULL,
  birth_date date NOT NULL
);

-- Предметы
CREATE TABLE IF NOT EXISTS items (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  name varchar NOT NULL,
  category varchar NOT NULL,
  inventory_number varchar UNIQUE NOT NULL,
  characteristics text,
  cost numeric(12,2),
  condition varchar DEFAULT 'Исправен',
  status varchar DEFAULT 'В наличии',
  registration_date timestamptz DEFAULT now(),
  storage_note varchar,
  photo_url text
);

-- Заявления
CREATE TABLE IF NOT EXISTS applications (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  app_number varchar UNIQUE,
  created_at date,
  recipient_id int NOT NULL REFERENCES recipients(id) ON DELETE CASCADE,
  item_id int REFERENCES items(id),
  is_representative bool DEFAULT false,
  rep_type varchar,
  rep_full_name varchar,
  rep_passport varchar,
  rep_phone varchar,
  has_optional_docs bool DEFAULT false,
  deadline_date date,
  delivery_method varchar,
  status varchar DEFAULT 'Черновик',
  rejection_reason text,
  decision_number varchar,
  decision_date date,
  child_full_name text,
  child_birth_date date,
  right_confirmed bool DEFAULT false,
  personal_data_consent bool DEFAULT false
);

CREATE TABLE IF NOT EXISTS application_documents (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  application_id int NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  doc_group varchar NOT NULL,
  doc_title varchar NOT NULL,
  verification_status varchar DEFAULT 'На проверке',
  comment text,
  file_url text,
  file_name text
);

CREATE TABLE IF NOT EXISTS application_categories (
  application_id int NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  category_id int NOT NULL REFERENCES family_categories(id) ON DELETE CASCADE,
  PRIMARY KEY (application_id, category_id)
);

CREATE TABLE IF NOT EXISTS decisions (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  application_id int NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  decision_number varchar UNIQUE NOT NULL,
  decision_date date NOT NULL,
  decision_type varchar NOT NULL,
  rejection_reason text,
  signed_by varchar,
  document_url text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS application_status_history (
  id bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  application_id int NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  old_status varchar,
  new_status varchar NOT NULL,
  changed_by bigint REFERENCES users(id),
  changed_at timestamptz DEFAULT now(),
  comment text
);

-- Договоры, выдачи, возвраты, списания
CREATE TABLE IF NOT EXISTS contracts (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  contract_number varchar UNIQUE NOT NULL,
  conclusion_date date NOT NULL,
  application_id int REFERENCES applications(id),
  recipient_id int REFERENCES recipients(id),
  item_id int REFERENCES items(id),
  start_date date NOT NULL,
  end_date date NOT NULL,
  status varchar DEFAULT 'Черновик',
  extended_to date,
  amendment_number varchar,
  responsible_person varchar
);

CREATE TABLE IF NOT EXISTS issuances (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  contract_id int NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  act_number varchar,
  issue_date date NOT NULL,
  condition_on_issue varchar,
  return_due_date date NOT NULL,
  safety_instructed bool DEFAULT false,
  notes text,
  responsible_person varchar
);

CREATE TABLE IF NOT EXISTS returns (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  contract_id int NOT NULL REFERENCES contracts(id) ON DELETE CASCADE,
  act_number varchar,
  return_date date NOT NULL,
  condition_on_return varchar,
  damages_description text,
  needs_repair bool DEFAULT false,
  responsible_person varchar
);

CREATE TABLE IF NOT EXISTS write_offs (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  item_id int NOT NULL REFERENCES items(id),
  reason text NOT NULL,
  write_off_date date NOT NULL,
  act_number varchar NOT NULL,
  responsible_person varchar NOT NULL
);

-- Уведомления
CREATE TABLE IF NOT EXISTS notifications (
  id int PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  recipient_id int REFERENCES recipients(id) ON DELETE CASCADE,
  application_id int REFERENCES applications(id) ON DELETE CASCADE,
  message text NOT NULL,
  created_at timestamp DEFAULT now(),
  is_read bool DEFAULT false
);

-- RLS: доступ только через серверный API (service_role)
DO $$ DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['family_categories','documents_catalog','users','staff','recipients','children','items','applications','application_documents','application_categories','decisions','application_status_history','contracts','issuances','returns','write_offs','notifications']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
