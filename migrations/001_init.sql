-- bemyn — initial schema (PostgreSQL 13+; gen_random_uuid is built in)

-- ── Admin, sessions, audit ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS admin_users (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email           text NOT NULL UNIQUE,
  name            text NOT NULL,
  role            text NOT NULL CHECK (role IN ('super_admin','marketing','formulation','orders')),
  password_hash   text NOT NULL,
  totp_secret     text,
  totp_enabled    boolean NOT NULL DEFAULT false,
  is_active       boolean NOT NULL DEFAULT true,
  failed_attempts integer NOT NULL DEFAULT 0,
  locked_until    timestamptz,
  last_login_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    uuid NOT NULL REFERENCES admin_users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,
  mfa_passed  boolean NOT NULL DEFAULT false,
  ip          text,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz
);
CREATE INDEX IF NOT EXISTS admin_sessions_admin_idx ON admin_sessions(admin_id);

CREATE TABLE IF NOT EXISTS audit_log (
  id          bigserial PRIMARY KEY,
  admin_id    uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  admin_email text,
  action      text NOT NULL,
  entity      text,
  entity_id   text,
  before      jsonb,
  after       jsonb,
  meta        jsonb,
  ip          text,
  user_agent  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_created_idx ON audit_log(created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_admin_idx ON audit_log(admin_id);
CREATE INDEX IF NOT EXISTS audit_log_entity_idx ON audit_log(entity, entity_id);

-- Audit rows are append-only: block updates and deletes at the database level.
CREATE OR REPLACE FUNCTION audit_log_immutable() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log is append-only';
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS audit_log_no_update ON audit_log;
CREATE TRIGGER audit_log_no_update BEFORE UPDATE OR DELETE ON audit_log
  FOR EACH ROW EXECUTE FUNCTION audit_log_immutable();

CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ── Customers (leads) ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS customers (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone             text UNIQUE,
  email             text,
  name              text,
  locale            text NOT NULL DEFAULT 'en',
  city              text,
  source            text NOT NULL DEFAULT 'hair_id',
  stage             text NOT NULL DEFAULT 'lead' CHECK (stage IN ('lead','verified','customer','subscriber','lost')),
  marketing_consent boolean NOT NULL DEFAULT false,
  referral_code     text UNIQUE,
  referred_by       text,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customers_created_idx ON customers(created_at DESC);

-- ── Hair ID diagnosis sessions ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS diagnosis_sessions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id      uuid REFERENCES customers(id) ON DELETE SET NULL,
  locale           text NOT NULL DEFAULT 'en',
  status           text NOT NULL DEFAULT 'started'
                   CHECK (status IN ('started','inputs','questions','personalize','verify','completed','abandoned')),
  path             text NOT NULL DEFAULT 'ai' CHECK (path IN ('ai','quiz')),
  consent_analysis boolean NOT NULL DEFAULT false,
  consent_training boolean NOT NULL DEFAULT false,
  evidence         jsonb NOT NULL DEFAULT '[]'::jsonb,
  answers          jsonb NOT NULL DEFAULT '[]'::jsonb,
  posteriors       jsonb,
  confidence       jsonb,
  conflicts        jsonb NOT NULL DEFAULT '[]'::jsonb,
  hair_id          text,
  final_hair_id    text,
  needs_review     boolean NOT NULL DEFAULT false,
  review_reasons   jsonb NOT NULL DEFAULT '[]'::jsonb,
  reviewed_by      uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  reviewed_at      timestamptz,
  transcript       text,
  voice_summary    jsonb,
  profile          jsonb NOT NULL DEFAULT '{}'::jsonb,
  recommended_skus text[] NOT NULL DEFAULT '{}',
  utm              jsonb,
  user_agent       text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  completed_at     timestamptz
);
CREATE INDEX IF NOT EXISTS sessions_created_idx ON diagnosis_sessions(created_at DESC);
CREATE INDEX IF NOT EXISTS sessions_review_idx ON diagnosis_sessions(needs_review) WHERE needs_review;
CREATE INDEX IF NOT EXISTS sessions_customer_idx ON diagnosis_sessions(customer_id);

-- ── Media (customer photos/voice are private; site images are public) ─
CREATE TABLE IF NOT EXISTS media (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id   uuid REFERENCES diagnosis_sessions(id) ON DELETE CASCADE,
  kind         text NOT NULL CHECK (kind IN ('voice','photo','site')),
  slot         text,
  mime         text NOT NULL,
  bytes        bytea NOT NULL,
  size         integer NOT NULL,
  is_private   boolean NOT NULL DEFAULT true,
  alt_en       text,
  alt_ar       text,
  analysis     jsonb,
  delete_after timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS media_session_idx ON media(session_id);
CREATE INDEX IF NOT EXISTS media_delete_idx ON media(delete_after) WHERE delete_after IS NOT NULL;

-- ── Question bank (fully editable from the admin) ─────────────────────
CREATE TABLE IF NOT EXISTS questions (
  id             text PRIMARY KEY,
  dimension      text NOT NULL CHECK (dimension IN ('scalp','hijab','texture','thickness','porosity','damage')),
  prompt_en      text NOT NULL,
  prompt_ar      text NOT NULL,
  help_en        text,
  help_ar        text,
  effort_seconds integer NOT NULL DEFAULT 6,
  decisive       boolean NOT NULL DEFAULT false,
  is_microtest   boolean NOT NULL DEFAULT false,
  active         boolean NOT NULL DEFAULT true,
  sort           integer NOT NULL DEFAULT 100,
  options        jsonb NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- ── Products and Hair ID → SKU rules ──────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku            text NOT NULL UNIQUE,
  kind           text NOT NULL CHECK (kind IN ('shampoo','conditioner','mask','leave_in','serum','scrub','other')),
  name_en        text NOT NULL,
  name_ar        text NOT NULL,
  description_en text,
  description_ar text,
  size_ml        integer,
  price_jod      numeric(10,3) NOT NULL,
  active         boolean NOT NULL DEFAULT true,
  image_media_id uuid REFERENCES media(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS id_mappings (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_kind text NOT NULL,
  pattern      text NOT NULL,
  sku          text NOT NULL,
  priority     integer NOT NULL DEFAULT 10,
  note         text,
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS id_mappings_kind_idx ON id_mappings(product_kind, priority DESC);

-- ── CMS ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS content_blocks (
  key        text NOT NULL,
  locale     text NOT NULL CHECK (locale IN ('en','ar')),
  value      text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (key, locale)
);

CREATE TABLE IF NOT EXISTS seo_pages (
  path        text NOT NULL,
  locale      text NOT NULL CHECK (locale IN ('en','ar')),
  title       text NOT NULL,
  description text NOT NULL,
  og_image    text,
  noindex     boolean NOT NULL DEFAULT false,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (path, locale)
);

-- ── OTP ───────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS otp_codes (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       text NOT NULL,
  session_id  uuid REFERENCES diagnosis_sessions(id) ON DELETE CASCADE,
  code_hash   text NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS otp_phone_idx ON otp_codes(phone, created_at DESC);

-- ── Orders ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number     bigserial UNIQUE,
  customer_id      uuid REFERENCES customers(id) ON DELETE SET NULL,
  session_id       uuid REFERENCES diagnosis_sessions(id) ON DELETE SET NULL,
  hair_id          text,
  items            jsonb NOT NULL,
  subtotal         numeric(10,3) NOT NULL,
  discount         numeric(10,3) NOT NULL DEFAULT 0,
  delivery_fee     numeric(10,3) NOT NULL DEFAULT 0,
  total            numeric(10,3) NOT NULL,
  currency         text NOT NULL DEFAULT 'JOD',
  type             text NOT NULL DEFAULT 'one_time' CHECK (type IN ('one_time','subscription')),
  interval_weeks   integer,
  next_delivery_at date,
  payment_provider text NOT NULL,
  payment_status   text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','cod_pending','paid','failed','refunded')),
  provider_ref     text,
  status           text NOT NULL DEFAULT 'new' CHECK (status IN ('new','confirmed','in_production','shipped','delivered','cancelled')),
  shipping         jsonb NOT NULL,
  referral_code    text,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created_at DESC);
CREATE INDEX IF NOT EXISTS orders_customer_idx ON orders(customer_id);
