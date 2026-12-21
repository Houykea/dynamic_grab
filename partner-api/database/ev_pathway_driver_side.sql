-- EV Pathway: what the driver app needs from the partner side.
-- Run after ev_pathway_rent_and_steps.sql:
--   psql "$DATABASE_URL" -f database/ev_pathway_driver_side.sql
--
--   maker_offers     an EV maker's prices for rent and rent to buy (rtb)
--   trade_in_checks  the EV maker's check of the driver's old vehicle
--   payments         daily payments taken from the driver's Grab earnings
--
-- Plans: loan (bank), and rent, rtb, trade_in (EV maker).

begin;

-- ---------------------------------------------------------------- plans
alter table applications drop constraint if exists applications_plan_check;
alter table applications
  add constraint applications_plan_check check (plan in ('loan', 'rent', 'rtb', 'trade_in'));

-- ---------------------------------------------------------------- maker offers
create table if not exists maker_offers (
  id               uuid primary key default gen_random_uuid(),
  maker_id         uuid not null references partners (id) on delete cascade,
  ev_model_id      uuid not null references ev_models (id) on delete cascade,
  rent_daily_usd   numeric(8,2) check (rent_daily_usd > 0),    -- null: no rent plan
  rtb_daily_usd    numeric(8,2) check (rtb_daily_usd > 0),     -- null: no rent to buy
  rtb_months       int check (rtb_months > 0),                 -- the EV is the driver's after this
  trial_days       int not null default 0 check (trial_days >= 0),
  deposit_usd      numeric(10,2) not null default 0 check (deposit_usd >= 0),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists maker_offers_maker on maker_offers (maker_id);

alter table applications
  add column if not exists maker_offer_id uuid references maker_offers (id),
  add column if not exists rtb_months int check (rtb_months > 0);

-- ---------------------------------------------------------------- trade-in
create table if not exists trade_in_checks (
  id               uuid primary key default gen_random_uuid(),
  application_id   uuid not null unique references applications (id) on delete cascade,
  old_vehicle      text not null,                              -- for example "Honda Dream 2018"
  value_usd        numeric(10,2) not null check (value_usd >= 0),
  result           text not null check (result in ('accepted', 'rejected')),
  note             text,
  checked_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------- daily payments
create table if not exists payments (
  id               bigint generated always as identity primary key,
  application_id   uuid not null references applications (id) on delete cascade,
  paid_on          date not null,
  amount_usd       numeric(8,2) not null check (amount_usd > 0),
  source           text not null default 'grab_earnings',
  created_at       timestamptz not null default now(),
  unique (application_id, paid_on)
);

commit;
