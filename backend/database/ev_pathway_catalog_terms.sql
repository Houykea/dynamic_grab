-- What the driver app shows for each loan product and EV model, so partners set it themselves.
-- Run after ev_pathway_driver_side.sql. Safe to run again.
begin;

alter table loan_products
  add column if not exists down_payment_pct numeric(5,2) not null default 10 check (down_payment_pct between 0 and 90),
  add column if not exists max_share_pct    numeric(5,2) not null default 35 check (max_share_pct between 1 and 100), -- of the driver's earnings
  add column if not exists min_rating       numeric(2,1) not null default 4.5 check (min_rating between 0 and 5),
  add column if not exists answer_days      int not null default 2 check (answer_days between 1 and 60),
  add column if not exists vehicle_types    text[] not null default '{tuktuk,moto,car}';

alter table ev_models
  add column if not exists range_km        int check (range_km > 0),
  add column if not exists battery_kwh     numeric(6,1) check (battery_kwh > 0),
  add column if not exists rtb_per_day_usd numeric(8,2) check (rtb_per_day_usd > 0), -- rent to buy; null when there is none
  add column if not exists rtb_months      int check (rtb_months > 0),
  add column if not exists trial_days      int not null default 0 check (trial_days >= 0),
  add column if not exists deposit_usd     numeric(10,2) not null default 0 check (deposit_usd >= 0);

commit;
