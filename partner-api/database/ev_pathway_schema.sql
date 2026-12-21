-- EV Pathway database schema (Supabase Postgres, Singapore region)
-- Run once in the Supabase SQL editor, or with: psql "$DATABASE_URL" -f ev_pathway_schema.sql
--
-- 15 tables in 5 groups:
--   Drivers:      drivers, driver_documents, income_reports
--   Partners:     partners, loan_products, ev_models
--   Loan flow:    applications, consents, handovers
--   Partner API:  events, webhooks, webhook_deliveries
--   Security:     profiles, api_keys, audit_log
--
-- Sandbox: drivers and applications carry is_test. A test API key sees only is_test rows,
-- a live key never does.
--
-- Who sees what (row level security):
--   Grab staff  -> every row
--   Bank        -> its own loan products, and applications for them only after the driver consents
--   EV maker    -> its own EV models, and applications for them only after the bank approves
--   Driver      -> their own rows, read only (the one write is ticking consent)
--   API gateway -> uses the service_role key, which skips these rules, and checks the partner API key itself

begin;

-- ---------------------------------------------------------------- types

create type user_role          as enum ('grab_staff', 'partner_user');
create type partner_type       as enum ('bank', 'ev_maker');
create type partner_status     as enum ('pending', 'approved', 'suspended');
create type vehicle_type       as enum ('moto', 'tuktuk', 'car');          -- 2W, 3W, 4W
create type document_type      as enum ('national_id', 'driver_licence');
create type income_source      as enum ('mock', 'grab_api');
create type application_status as enum (
  'draft',          -- staff matched an offer, waiting for driver consent
  'sent_to_bank',   -- consent given, bank can see it
  'approved',
  'rejected',
  'handed_over',    -- EV maker recorded the handover
  'cancelled'
);

-- ---------------------------------------------------------------- security: logins

-- One row per portal login (Grab staff or a partner's employee).
-- Drivers log in to the driver app and are linked through drivers.user_id instead.
create table profiles (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  role        user_role not null,
  partner_id  uuid,                              -- set for partner_user only (FK added below)
  full_name   text not null,
  created_at  timestamptz not null default now(),
  constraint partner_user_has_partner check ((role = 'partner_user') = (partner_id is not null))
);

-- ---------------------------------------------------------------- partners

create table partners (
  id              uuid primary key default gen_random_uuid(),
  type            partner_type not null,
  legal_name      text not null,
  licence_no      text not null,                 -- NBC licence (bank) or business registration (EV maker)
  contact_name    text not null,
  contact_phone   text not null,
  contact_email   text not null,
  api_contact     text,
  showroom_address text,                         -- EV makers
  status          partner_status not null default 'pending',
  approved_by     uuid references auth.users (id),
  approved_at     timestamptz,
  live_enabled_at timestamptz,                   -- set by staff after the go-live check; live keys need it
  created_at      timestamptz not null default now(),
  unique (type, licence_no)
);

alter table profiles
  add constraint profiles_partner_fk foreign key (partner_id) references partners (id) on delete cascade;

-- API keys: only a hash is stored. The full key is shown once when issued (see issue_api_key).
-- Key format: evp_test_<64 hex> or evp_live_<64 hex>.
create table api_keys (
  id           uuid primary key default gen_random_uuid(),
  partner_id   uuid not null references partners (id) on delete cascade,
  key_prefix   text not null unique,             -- mode + first 8 random characters, e.g. evp_live_1a2b3c4d
  key_hash     text not null,                    -- sha256 of the full key
  is_test      boolean not null default false,   -- test key: sandbox data only (also used by the AI agent demo)
  created_by   uuid references auth.users (id),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at   timestamptz
);

create table loan_products (
  id                       uuid primary key default gen_random_uuid(),
  bank_id                  uuid not null references partners (id) on delete cascade,
  name                     text not null,
  rate_min_pct             numeric(5,2) not null check (rate_min_pct >= 0),
  rate_max_pct             numeric(5,2) not null,
  term_months              int[] not null,       -- e.g. {12,24,36}
  max_amount_usd           numeric(12,2) not null check (max_amount_usd > 0),
  min_months_on_grab       int not null default 0,
  min_monthly_earnings_usd numeric(10,2) not null default 0,
  documents_needed         text[] not null default '{}',
  is_active                boolean not null default true,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  check (rate_max_pct >= rate_min_pct)
);

create table ev_models (
  id                      uuid primary key default gen_random_uuid(),
  maker_id                uuid not null references partners (id) on delete cascade,
  model_name              text not null,
  vehicle_type            vehicle_type not null,
  price_usd               numeric(12,2) not null check (price_usd > 0),
  battery_warranty_months int,
  rent_per_day_usd        numeric(8,2),          -- null when there is no rent plan
  stock                   int not null default 0 check (stock >= 0),
  is_active               boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- A loan product must belong to a bank, an EV model to an EV maker.
create or replace function check_partner_type() returns trigger
language plpgsql as $$
declare
  want partner_type := tg_argv[0]::partner_type;
  pid  uuid := (to_jsonb(new) ->> tg_argv[1])::uuid;
begin
  if not exists (select 1 from partners where id = pid and type = want) then
    raise exception '% must belong to a partner of type %', tg_table_name, want;
  end if;
  return new;
end $$;

create trigger loan_products_bank_only before insert or update of bank_id on loan_products
  for each row execute function check_partner_type('bank', 'bank_id');
create trigger ev_models_maker_only before insert or update of maker_id on ev_models
  for each row execute function check_partner_type('ev_maker', 'maker_id');

-- ---------------------------------------------------------------- drivers

-- Drivers are recruited and registered by Grab staff. Drivers never self-register.
create table drivers (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid unique references auth.users (id) on delete set null,  -- driver app login, view only
  grab_driver_id  text not null unique,
  full_name       text not null,
  phone           text not null unique,
  vehicle_type    vehicle_type not null,
  province        text not null default 'Phnom Penh',
  created_by      uuid not null references auth.users (id),                   -- the Grab staff member
  is_test         boolean not null default false,                             -- sandbox driver, fake data
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ID card and licence photos. The file lives in the private storage bucket "driver-documents".
create table driver_documents (
  id            uuid primary key default gen_random_uuid(),
  driver_id     uuid not null references drivers (id) on delete cascade,
  doc_type      document_type not null,
  storage_path  text not null unique,           -- e.g. driver-documents/<driver_id>/national_id.jpg
  uploaded_by   uuid not null references auth.users (id),
  uploaded_at   timestamptz not null default now()
);

-- The Grab income report. One row per pull from Grab trip data (mock during the build).
create table income_reports (
  id                       uuid primary key default gen_random_uuid(),
  driver_id                uuid not null references drivers (id) on delete cascade,
  months_on_grab           int not null check (months_on_grab >= 0),
  trips_per_month          int not null check (trips_per_month >= 0),
  avg_monthly_earnings_usd numeric(10,2) not null check (avg_monthly_earnings_usd >= 0),
  rating                   numeric(2,1) check (rating between 0 and 5),
  source                   income_source not null default 'mock',
  period_end               date not null default current_date,
  created_at               timestamptz not null default now()
);

-- ---------------------------------------------------------------- loan flow

create table applications (
  id                uuid primary key default gen_random_uuid(),
  driver_id         uuid not null references drivers (id) on delete restrict,
  loan_product_id   uuid not null references loan_products (id),
  ev_model_id       uuid not null references ev_models (id),
  income_report_id  uuid not null references income_reports (id),   -- the report the bank sees
  loan_amount_usd   numeric(12,2) not null check (loan_amount_usd > 0),
  term_months       int not null check (term_months > 0),
  daily_payment_usd numeric(8,2) not null,
  status            application_status not null default 'draft',
  offered_rate_pct  numeric(5,2),                 -- set by the bank
  payout_date       date,                         -- set by the bank
  decision_note     text,
  is_test           boolean not null default false,  -- copied from the driver
  created_by        uuid references auth.users (id),
  created_at        timestamptz not null default now(),
  sent_at           timestamptz,
  decided_at        timestamptz,
  updated_at        timestamptz not null default now()
);

-- The driver's yes to sharing their income report with the bank. Required before sent_to_bank.
create table consents (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references applications (id) on delete cascade,
  consent_text    text not null,                -- the exact wording the driver agreed to
  given_via       text not null check (given_via in ('driver_app', 'staff_tablet')),
  given_at        timestamptz not null default now(),
  revoked_at      timestamptz
);
create unique index one_live_consent on consents (application_id) where revoked_at is null;

create table handovers (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null unique references applications (id) on delete cascade,
  handover_date   date not null,
  plate_number    text,
  recorded_by     uuid references auth.users (id),
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------- partner API: events and webhooks

-- One row per thing a partner should hear about. Partners read these with GET /v1/events?after={id}.
-- Written by triggers below, so changes from the portal and from the API both create events.
create table events (
  id              bigint generated always as identity primary key,
  partner_id      uuid not null references partners (id) on delete cascade,
  type            text not null check (type in (
                    'application.sent_to_bank', 'application.consent_revoked', 'application.approved',
                    'application.cancelled', 'application.handed_over')),
  application_id  uuid not null references applications (id) on delete cascade,
  is_test         boolean not null default false,
  created_at      timestamptz not null default now()
);

-- Where a partner wants events pushed. One live and one test URL at most.
-- The secret signs each delivery (HMAC-SHA256). Move it to Supabase Vault before real partners join.
create table webhooks (
  id          uuid primary key default gen_random_uuid(),
  partner_id  uuid not null references partners (id) on delete cascade,
  url         text not null check (url ~ '^https://'),
  secret      text not null,
  is_test     boolean not null default false,
  created_at  timestamptz not null default now(),
  revoked_at  timestamptz
);
create unique index one_live_webhook on webhooks (partner_id, is_test) where revoked_at is null;

-- Each try to send one event to one webhook. Retries after 1 min, 10 min and 1 h, then failed.
create table webhook_deliveries (
  id               bigint generated always as identity primary key,
  webhook_id       uuid not null references webhooks (id) on delete cascade,
  event_id         bigint not null references events (id) on delete cascade,
  status           text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  attempts         int not null default 0,
  next_attempt_at  timestamptz not null default now(),
  last_status_code int,
  last_error       text,
  created_at       timestamptz not null default now(),
  delivered_at     timestamptz,
  unique (webhook_id, event_id)
);

-- ---------------------------------------------------------------- audit log

-- Append only. Triggers write every change; the API gateway also writes one row per partner call.
create table audit_log (
  id            bigint generated always as identity primary key,
  at            timestamptz not null default now(),
  actor_user    uuid,                           -- auth.uid(), null for API key calls
  actor_partner uuid,                           -- set for API key calls
  via           text not null default 'portal' check (via in ('portal', 'api', 'system')),
  action        text not null,                  -- INSERT, UPDATE, DELETE, or an API route
  table_name    text,
  row_id        uuid,
  old_data      jsonb,
  new_data      jsonb
);
create index audit_log_row on audit_log (table_name, row_id);
create index audit_log_at on audit_log (at desc);

-- ---------------------------------------------------------------- indexes for lookups and matching

create index on driver_documents (driver_id);
create index on income_reports (driver_id, created_at desc);
create index on loan_products (bank_id);
create index on loan_products (min_months_on_grab, min_monthly_earnings_usd) where is_active;
create index on ev_models (maker_id);
create index on ev_models (vehicle_type) where is_active and stock > 0;
create index on applications (driver_id);
create index on applications (loan_product_id);
create index on applications (ev_model_id);
create index on applications (status);
create index on api_keys (partner_id);
create index on drivers (is_test) where is_test;
create index on events (partner_id, is_test, id);
create index on webhook_deliveries (next_attempt_at) where status = 'pending';
create index audit_log_api_calls on audit_log (actor_partner, at desc) where via = 'api' and table_name is null;  -- rate limit

-- ---------------------------------------------------------------- business rules in the database

-- No consent, no bank. Also stamps sent_at and decided_at.
create or replace function application_status_rules() returns trigger
language plpgsql as $$
begin
  if new.status = 'sent_to_bank' and old.status is distinct from 'sent_to_bank' then
    if not exists (select 1 from consents c where c.application_id = new.id and c.revoked_at is null) then
      raise exception 'Driver consent is required before sending application % to the bank', new.id;
    end if;
    new.sent_at := now();
  end if;
  if new.status in ('approved', 'rejected') and old.status is distinct from new.status then
    new.decided_at := now();
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger applications_status_rules before update on applications
  for each row execute function application_status_rules();

-- A handover marks the application handed over and takes one EV out of stock (not for sandbox applications).
create or replace function after_handover() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update applications set status = 'handed_over' where id = new.application_id and status = 'approved';
  if not found then
    raise exception 'Application % is not approved', new.application_id;
  end if;
  update ev_models set stock = stock - 1      -- sandbox handovers leave real stock alone
   where id = (select ev_model_id from applications where id = new.application_id and not is_test);
  return new;
end $$;

create trigger handovers_after_insert after insert on handovers
  for each row execute function after_handover();

create or replace function touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;

create trigger drivers_touch       before update on drivers       for each row execute function touch_updated_at();
create trigger loan_products_touch before update on loan_products for each row execute function touch_updated_at();
create trigger ev_models_touch     before update on ev_models     for each row execute function touch_updated_at();

-- Audit trigger on every business table.
create or replace function write_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  j jsonb := to_jsonb(coalesce(new, old));
  api_partner uuid := nullif(current_setting('app.partner_id', true), '')::uuid;  -- set by the API gateway
begin
  insert into audit_log (actor_user, actor_partner, via, action, table_name, row_id, old_data, new_data)
  values (
    auth.uid(),
    api_partner,
    case when api_partner is not null then 'api' when auth.uid() is null then 'system' else 'portal' end,
    tg_op,
    tg_table_name,
    coalesce(j ->> 'id', j ->> 'user_id')::uuid,
    case when tg_op <> 'INSERT' then to_jsonb(old) end,
    case when tg_op <> 'DELETE' then to_jsonb(new) end
  );
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['profiles','partners','api_keys','loan_products','ev_models','drivers',
                           'driver_documents','income_reports','applications','consents','handovers','webhooks']
  loop
    execute format('create trigger %I after insert or update or delete on %I
                    for each row execute function write_audit()', t || '_audit', t);
  end loop;
end $$;

-- An application is a test one when its driver is.
create or replace function application_copy_test_flag() returns trigger
language plpgsql as $$
begin
  new.is_test := (select is_test from drivers where id = new.driver_id);
  return new;
end $$;

create trigger applications_test_flag before insert on applications
  for each row execute function application_copy_test_flag();

-- Status changes become events for the partner who must act next, or who must know.
create or replace function application_events() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  bank  uuid := (select bank_id from loan_products where id = new.loan_product_id);
  maker uuid := (select maker_id from ev_models where id = new.ev_model_id);
begin
  if new.status is not distinct from old.status then return new; end if;
  if new.status = 'sent_to_bank' then
    insert into events (partner_id, type, application_id, is_test) values (bank, 'application.sent_to_bank', new.id, new.is_test);
  elsif new.status = 'approved' then
    insert into events (partner_id, type, application_id, is_test) values (maker, 'application.approved', new.id, new.is_test);
  elsif new.status = 'handed_over' then
    insert into events (partner_id, type, application_id, is_test) values (bank, 'application.handed_over', new.id, new.is_test);
  elsif new.status = 'cancelled' then
    if old.status <> 'draft' then
      insert into events (partner_id, type, application_id, is_test) values (bank, 'application.cancelled', new.id, new.is_test);
    end if;
    if old.status = 'approved' then
      insert into events (partner_id, type, application_id, is_test) values (maker, 'application.cancelled', new.id, new.is_test);
    end if;
  end if;
  return new;
end $$;

create trigger applications_events after update of status on applications
  for each row execute function application_events();

-- A driver taking back consent tells the bank, if the bank already has the application.
create or replace function consent_revoked_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare app applications;
begin
  if old.revoked_at is null and new.revoked_at is not null then
    select * into app from applications where id = new.application_id;
    if app.status <> 'draft' then
      insert into events (partner_id, type, application_id, is_test)
      select lp.bank_id, 'application.consent_revoked', app.id, app.is_test from loan_products lp where lp.id = app.loan_product_id;
    end if;
  end if;
  return new;
end $$;

create trigger consents_revoked_event after update of revoked_at on consents
  for each row execute function consent_revoked_event();

-- Each new event is queued for the partner's webhook of the same mode (test or live).
create or replace function queue_webhook_deliveries() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into webhook_deliveries (webhook_id, event_id)
  select w.id, new.id from webhooks w
   where w.partner_id = new.partner_id and w.is_test = new.is_test and w.revoked_at is null;
  return new;
end $$;

create trigger events_queue_webhooks after insert on events
  for each row execute function queue_webhook_deliveries();

-- ---------------------------------------------------------------- helper functions for the rules

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where user_id = auth.uid() and role = 'grab_staff')
$$;

create or replace function my_partner() returns uuid
language sql stable security definer set search_path = public as $$
  select partner_id from profiles where user_id = auth.uid() and role = 'partner_user'
$$;

create or replace function my_driver() returns uuid
language sql stable security definer set search_path = public as $$
  select id from drivers where user_id = auth.uid()
$$;

-- Applications a bank may see: its own products, consent given, already sent.
create or replace function bank_can_see(app applications) returns boolean
language sql stable security definer set search_path = public as $$
  select app.status <> 'draft'
     and exists (select 1 from loan_products lp where lp.id = app.loan_product_id and lp.bank_id = my_partner())
     and exists (select 1 from consents c where c.application_id = app.id and c.revoked_at is null)
$$;

-- Applications an EV maker may see: its own models, bank already approved.
create or replace function maker_can_see(app applications) returns boolean
language sql stable security definer set search_path = public as $$
  select app.status in ('approved', 'handed_over')
     and exists (select 1 from ev_models m where m.id = app.ev_model_id and m.maker_id = my_partner())
$$;

-- ---------------------------------------------------------------- row level security

alter table profiles         enable row level security;
alter table partners         enable row level security;
alter table api_keys         enable row level security;
alter table loan_products    enable row level security;
alter table ev_models        enable row level security;
alter table drivers          enable row level security;
alter table driver_documents enable row level security;
alter table income_reports   enable row level security;
alter table applications     enable row level security;
alter table consents         enable row level security;
alter table handovers        enable row level security;
alter table audit_log        enable row level security;
alter table events             enable row level security;
alter table webhooks           enable row level security;
alter table webhook_deliveries enable row level security;

-- Grab staff: full access to everything except the audit log, which is read only.
do $$
declare t text;
begin
  foreach t in array array['profiles','partners','api_keys','loan_products','ev_models','drivers',
                           'driver_documents','income_reports','applications','consents','handovers',
                           'events','webhooks','webhook_deliveries']
  loop
    execute format('create policy staff_all on %I for all to authenticated using (is_staff()) with check (is_staff())', t);
  end loop;
end $$;
create policy staff_read on audit_log for select to authenticated using (is_staff());

-- Everyone: read own profile.
create policy own_profile on profiles for select to authenticated using (user_id = auth.uid());

-- Partners: see and edit their own company row (status and approval stay with staff, see column grants).
create policy partner_own_row on partners for select to authenticated using (id = my_partner());
create policy partner_edit_row on partners for update to authenticated using (id = my_partner()) with check (id = my_partner());

-- Partners: see their own API keys (prefix only matters, the hash is useless without the key).
create policy partner_own_keys on api_keys for select to authenticated using (partner_id = my_partner());

-- Catalog: any logged-in user sees active offers from approved partners. Partners manage their own.
create policy catalog_read on loan_products for select to authenticated
  using (is_active and exists (select 1 from partners p where p.id = bank_id and p.status = 'approved'));
create policy bank_manage on loan_products for all to authenticated
  using (bank_id = my_partner()) with check (bank_id = my_partner());

create policy catalog_read on ev_models for select to authenticated
  using (is_active and exists (select 1 from partners p where p.id = maker_id and p.status = 'approved'));
create policy maker_manage on ev_models for all to authenticated
  using (maker_id = my_partner()) with check (maker_id = my_partner());

-- Drivers: read own rows only.
create policy driver_self on drivers for select to authenticated using (id = my_driver());
create policy driver_self on income_reports for select to authenticated using (driver_id = my_driver());
create policy driver_self on applications for select to authenticated using (driver_id = my_driver());
create policy driver_self on handovers for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id and a.driver_id = my_driver()));
create policy driver_self on consents for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id and a.driver_id = my_driver()));
-- The driver's one write: ticking consent on their own application.
create policy driver_gives_consent on consents for insert to authenticated
  with check (given_via = 'driver_app'
              and exists (select 1 from applications a where a.id = application_id and a.driver_id = my_driver()));
create policy driver_revokes_consent on consents for update to authenticated
  using (exists (select 1 from applications a where a.id = application_id and a.driver_id = my_driver()))
  with check (exists (select 1 from applications a where a.id = application_id and a.driver_id = my_driver()));

-- Banks: applications for their products after consent, plus that driver and income report.
create policy bank_apps on applications for select to authenticated using (bank_can_see(applications));
create policy bank_decides on applications for update to authenticated
  using (bank_can_see(applications) and status = 'sent_to_bank')
  with check (status in ('sent_to_bank', 'approved', 'rejected'));
create policy bank_drivers on drivers for select to authenticated
  using (exists (select 1 from applications a where a.driver_id = drivers.id and bank_can_see(a)));
create policy bank_income on income_reports for select to authenticated
  using (exists (select 1 from applications a where a.income_report_id = income_reports.id and bank_can_see(a)));

-- EV makers: approved buyers of their models, the driver's name, and the handover they record.
create policy maker_apps on applications for select to authenticated using (maker_can_see(applications));
create policy maker_drivers on drivers for select to authenticated
  using (exists (select 1 from applications a where a.driver_id = drivers.id and maker_can_see(a)));
create policy maker_handover_read on handovers for select to authenticated
  using (exists (select 1 from applications a where a.id = application_id and maker_can_see(a)));
create policy maker_handover_write on handovers for insert to authenticated
  with check (exists (select 1 from applications a where a.id = application_id and maker_can_see(a)));

-- Partner API tables: partners read their own events, webhooks and deliveries in the portal key screen.
-- Webhooks are created through the API (POST /v1/webhooks), which returns the secret once.
create policy partner_events on events for select to authenticated using (partner_id = my_partner());
create policy partner_webhooks on webhooks for select to authenticated using (partner_id = my_partner());
create policy partner_deliveries on webhook_deliveries for select to authenticated
  using (exists (select 1 from webhooks w where w.id = webhook_id and w.partner_id = my_partner()));
revoke select on webhooks from authenticated;  -- the secret column stays hidden
grant  select (id, partner_id, url, is_test, created_at, revoked_at) on webhooks to authenticated;

-- driver_documents: staff only (covered by staff_all). Banks and EV makers never see ID photos.

-- Column limits: partners may not change these columns even on rows they can update.
revoke update on partners from authenticated;
grant  update (legal_name, contact_name, contact_phone, contact_email, api_contact, showroom_address)
  on partners to authenticated;
-- Staff still need full updates on partners, so give them a function for approval.
create or replace function approve_partner(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only Grab staff can approve partners'; end if;
  update partners set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = p_id;
end $$;

-- Staff turn on live keys after the partner passes the go-live check in the sandbox.
create or replace function enable_live_keys(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'Only Grab staff can enable live keys'; end if;
  update partners set live_enabled_at = now() where id = p_id and status = 'approved';
  if not found then raise exception 'Partner % is not approved', p_id; end if;
end $$;

-- Issue an API key. Called by staff, or by the partner's own portal user. Returns the full key once;
-- only its sha256 is stored. Up to 2 live keys at a time, so a partner can rotate without downtime.
create or replace function issue_api_key(p_partner uuid, p_test boolean) returns text
language plpgsql security definer set search_path = public as $$
declare
  p    partners;
  raw  text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  full_key text := case when p_test then 'evp_test_' else 'evp_live_' end || raw;
begin
  if not (is_staff() or my_partner() = p_partner or auth.uid() is null) then  -- null uid: server side (service role)
    raise exception 'Not allowed to issue keys for partner %', p_partner;
  end if;
  select * into p from partners where id = p_partner;
  if p.status is distinct from 'approved' then raise exception 'Partner % is not approved', p_partner; end if;
  if not p_test and p.live_enabled_at is null then
    raise exception 'Live keys are not enabled yet. Pass the go-live check in the sandbox first.';
  end if;
  if (select count(*) from api_keys where partner_id = p_partner and is_test = p_test and revoked_at is null) >= 2 then
    raise exception 'Already 2 active keys of this kind. Revoke one first.';
  end if;
  insert into api_keys (partner_id, key_prefix, key_hash, is_test, created_by)
  values (p_partner, left(full_key, 17), encode(sha256(convert_to(full_key, 'UTF8')), 'hex'), p_test, auth.uid());
  return full_key;
end $$;

create or replace function revoke_api_key(p_key uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update api_keys set revoked_at = now()
   where id = p_key and revoked_at is null and (is_staff() or partner_id = my_partner());
  if not found then raise exception 'Key % not found', p_key; end if;
end $$;

revoke execute on function enable_live_keys(uuid), issue_api_key(uuid, boolean), revoke_api_key(uuid) from public, anon;
grant  execute on function enable_live_keys(uuid), issue_api_key(uuid, boolean), revoke_api_key(uuid) to authenticated;

revoke update on applications from authenticated;
grant  update (status, offered_rate_pct, payout_date, decision_note) on applications to authenticated;

-- Audit log is append only for everyone, including the service role through the API.
revoke update, delete, truncate on audit_log from authenticated, anon, service_role;

-- Anonymous visitors see nothing.
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------- private storage for ID photos

insert into storage.buckets (id, name, public)
values ('driver-documents', 'driver-documents', false)
on conflict (id) do nothing;

create policy staff_read_driver_docs on storage.objects for select to authenticated
  using (bucket_id = 'driver-documents' and is_staff());
create policy staff_upload_driver_docs on storage.objects for insert to authenticated
  with check (bucket_id = 'driver-documents' and is_staff());
create policy staff_delete_driver_docs on storage.objects for delete to authenticated
  using (bucket_id = 'driver-documents' and is_staff());

commit;
