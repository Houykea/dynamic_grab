-- EV Pathway: renting through the EV maker, and the steps between "approved" and "handed over".
-- Run after ev_pathway_schema.sql:
--   psql "$DATABASE_URL" -f database/ev_pathway_rent_and_steps.sql
--
-- Two ways a driver gets an EV:
--   loan: sent_to_bank -> (bank_review) -> approved -> ordered -> preparing -> ready -> handed_over
--   rent: sent_to_maker -> ordered -> preparing -> ready -> handed_over
--   rtb (rent to buy) and trade_in go through the EV maker the same way as rent.
-- "ordered", "preparing" and "ready" are optional: the EV maker may hand over straight away.

-- New statuses. These must be committed before anything below uses them, so they run on their own.
set client_min_messages = warning;

alter type application_status add value if not exists 'sent_to_maker' after 'sent_to_bank';
alter type application_status add value if not exists 'bank_review' after 'sent_to_maker';
alter type application_status add value if not exists 'ordered' after 'approved';
alter type application_status add value if not exists 'preparing' after 'ordered';
alter type application_status add value if not exists 'ready' after 'preparing';

begin;

-- ---------------------------------------------------------------- applications: loan or rent

alter table applications
  add column if not exists plan text not null default 'loan' check (plan in ('loan', 'rent', 'rtb', 'trade_in')),
  add column if not exists rent_per_day_usd numeric(8,2) check (rent_per_day_usd > 0),
  add column if not exists rent_days int check (rent_days > 0);

-- A rental has no bank, no loan amount and no loan term.
alter table applications
  alter column loan_product_id drop not null,
  alter column loan_amount_usd drop not null,
  alter column term_months drop not null,
  alter column daily_payment_usd drop not null;

alter table applications drop constraint if exists applications_plan_fields;
alter table applications add constraint applications_plan_fields check (
  case plan
    when 'loan' then loan_product_id is not null and loan_amount_usd is not null
      and term_months is not null and daily_payment_usd is not null
    else loan_product_id is null and rent_per_day_usd is not null and rent_days is not null
  end
);

create index if not exists applications_plan on applications (plan);

-- ---------------------------------------------------------------- events: new types

alter table events drop constraint if exists events_type_check;
alter table events add constraint events_type_check check (type in (
  'application.sent_to_bank', 'application.sent_to_maker', 'application.consent_revoked',
  'application.approved', 'application.ordered', 'application.preparing', 'application.ready',
  'application.cancelled', 'application.handed_over'));

-- ---------------------------------------------------------------- rules

-- No consent, no bank and no EV maker. Also stamps sent_at and decided_at.
create or replace function application_status_rules() returns trigger
language plpgsql as $$
begin
  if new.status in ('sent_to_bank', 'sent_to_maker') and old.status is distinct from new.status then
    if not exists (select 1 from consents c where c.application_id = new.id and c.revoked_at is null) then
      raise exception 'Driver consent is required before sending application % to the partner', new.id;
    end if;
    if new.status = 'sent_to_bank' and new.plan <> 'loan' then
      raise exception 'Application % is a rental, send it to the EV maker', new.id;
    end if;
    if new.status = 'sent_to_maker' and new.plan = 'loan' then
      raise exception 'Application % is a loan, send it to the bank', new.id;
    end if;
    new.sent_at := now();
  end if;

  -- The decision: the bank's for a loan, the EV maker's for a rental.
  if old.status is distinct from new.status and (
    new.status in ('approved', 'rejected') or (new.status = 'ordered' and old.status = 'sent_to_maker')
  ) then
    new.decided_at := now();
  end if;

  new.updated_at := now();
  return new;
end $$;

-- A handover marks the application handed over and takes one EV out of stock (not for sandbox applications).
create or replace function after_handover() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update applications set status = 'handed_over'
   where id = new.application_id and status in ('approved', 'ordered', 'preparing', 'ready');
  if not found then
    raise exception 'Application % is not ready for a handover', new.application_id;
  end if;
  update ev_models set stock = stock - 1      -- sandbox handovers leave real stock alone
   where id = (select ev_model_id from applications where id = new.application_id and not is_test);
  return new;
end $$;

-- Status changes become events for the partner who must act next, or who must know.
--   loan: the bank hears about new applications and about the EV after its approval;
--         the EV maker hears when the bank approves.
--   rent: the EV maker hears about new requests. There is no bank.
create or replace function application_events() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  bank  uuid := (select bank_id from loan_products where id = new.loan_product_id);
  maker uuid := (select maker_id from ev_models where id = new.ev_model_id);
  tell  uuid[] := '{}';
begin
  if new.status is not distinct from old.status then return new; end if;

  if new.status = 'sent_to_bank' then
    tell := array[bank];
  elsif new.status = 'sent_to_maker' then
    tell := array[maker];
  elsif new.status = 'approved' then
    tell := array[maker];
  elsif new.status in ('ordered', 'preparing', 'ready', 'handed_over') then
    tell := array[bank];                                  -- null for a rental: nobody else to tell
  elsif new.status = 'cancelled' then
    if old.status not in ('draft', 'sent_to_maker') and new.plan = 'loan' then
      tell := tell || bank;
    end if;
    if old.status in ('approved', 'ordered', 'preparing', 'ready')
       or (new.plan <> 'loan' and old.status <> 'draft') then
      tell := tell || maker;
    end if;
  end if;

  insert into events (partner_id, type, application_id, is_test)
  select p, 'application.' || new.status, new.id, new.is_test
    from unnest(tell) p
   where p is not null;

  return new;
end $$;

-- A driver taking back consent tells whoever has the application: the bank, or the EV maker for a rental.
create or replace function consent_revoked_event() returns trigger
language plpgsql security definer set search_path = public as $$
declare app applications;
begin
  if old.revoked_at is null and new.revoked_at is not null then
    select * into app from applications where id = new.application_id;
    if app.status <> 'draft' then
      insert into events (partner_id, type, application_id, is_test)
      select coalesce(
               (select lp.bank_id from loan_products lp where lp.id = app.loan_product_id),
               (select m.maker_id from ev_models m where m.id = app.ev_model_id)
             ),
             'application.consent_revoked', app.id, app.is_test;
    end if;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- who may see what (portal logins)

-- EV makers: bank-approved buyers of their models, and rent requests for their models after consent.
create or replace function maker_can_see(app applications) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from ev_models m where m.id = app.ev_model_id and m.maker_id = my_partner())
     and (
       app.status in ('approved', 'ordered', 'preparing', 'ready', 'handed_over')
       or (app.plan <> 'loan' and app.status <> 'draft'
           and exists (select 1 from consents c where c.application_id = app.id and c.revoked_at is null))
     )
$$;

-- A bank moves its own applications into review and decides them.
drop policy if exists bank_decides on applications;
create policy bank_decides on applications for update to authenticated
  using (bank_can_see(applications) and status in ('sent_to_bank', 'bank_review'))
  with check (status in ('sent_to_bank', 'bank_review', 'approved', 'rejected'));

-- An EV maker decides rentals and moves EVs through ordered, preparing and ready.
drop policy if exists maker_moves on applications;
create policy maker_moves on applications for update to authenticated
  using (maker_can_see(applications) and status in ('sent_to_maker', 'approved', 'ordered', 'preparing'))
  with check (status in ('ordered', 'rejected', 'preparing', 'ready'));

-- Rentals: the EV maker sees the income report, the same way a bank does for a loan.
drop policy if exists maker_rent_income on income_reports;
create policy maker_rent_income on income_reports for select to authenticated
  using (exists (select 1 from applications a
                  where a.income_report_id = income_reports.id and a.plan <> 'loan' and maker_can_see(a)));

commit;
