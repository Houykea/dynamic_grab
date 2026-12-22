-- EV Pathway: what the driver app needs from the partner side.
-- Run after ev_pathway_rent_and_steps.sql:
--   psql "$DATABASE_URL" -f database/ev_pathway_driver_side.sql
--
--   maker_offers     an EV maker's prices for rent and rent to buy (rtb)
--   trade_in_checks  the EV maker's check of the driver's old vehicle
--   payments         daily payments taken from the driver's Grab earnings
--   income_reports   earnings for each of the last 6 full months (monthly_earnings)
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

-- ---------------------------------------------------------------- earnings month by month
-- [{"month": "2026-07", "earnings_usd": 560}, ...], oldest first. Fewer than 6 for a newer driver.
alter table income_reports add column if not exists monthly_earnings jsonb;

-- Sample months for a mock report. They always average to avg_monthly_earnings_usd.
-- A report with source grab_api brings its own months and is never filled in here.
create or replace function mock_monthly_earnings(p_avg numeric, p_months_on_grab int, p_until date, p_seed uuid)
returns jsonb language plpgsql stable as $$
declare
  swing  numeric[] := '{0.92,1.04,0.98,1.07,0.95,1.04}';
  n      int := least(6, p_months_on_grab);
  first  int := (hashtext(p_seed::text) & 2147483647) % 6;
  total  numeric := 0;
  spent  numeric := 0;
  amount numeric;
  months jsonb := '[]';
begin
  if n < 1 then
    return null;
  end if;
  for i in 0..n - 1 loop
    total := total + swing[(first + i) % 6 + 1];
  end loop;
  for i in 0..n - 1 loop
    if i = n - 1 then
      amount := round(p_avg * n) - spent;
    else
      amount := round(p_avg * n * swing[(first + i) % 6 + 1] / total);
    end if;
    spent := spent + amount;
    months := months || jsonb_build_object(
      'month', to_char(p_until - make_interval(months => n - i), 'YYYY-MM'),
      'earnings_usd', amount);
  end loop;
  return months;
end $$;

create or replace function fill_mock_months() returns trigger language plpgsql as $$
begin
  new.monthly_earnings := mock_monthly_earnings(
    new.avg_monthly_earnings_usd, new.months_on_grab, new.period_end, new.id);
  return new;
end $$;

drop trigger if exists fill_mock_months on income_reports;
create trigger fill_mock_months before insert on income_reports
  for each row when (new.source = 'mock' and new.monthly_earnings is null)
  execute function fill_mock_months();

update income_reports
set monthly_earnings = mock_monthly_earnings(avg_monthly_earnings_usd, months_on_grab, period_end, id)
where source = 'mock' and monthly_earnings is null;

commit;
