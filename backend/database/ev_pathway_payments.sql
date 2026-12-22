-- Payments a driver really made, entered by the bank (loan) or EV maker (rent, rent to buy) that received them.
-- Run after ev_pathway_catalog_terms.sql. Safe to run again.
begin;

alter table payments
  add column if not exists reference   text,        -- receipt or transfer number
  add column if not exists recorded_by text,        -- who entered it
  add column if not exists removed_at  timestamptz, -- entered by mistake: kept, but no longer counted
  add column if not exists removed_by  text;
alter table payments alter column source set default 'partner';
-- A driver may pay twice on one day
alter table payments drop constraint if exists payments_application_id_paid_on_key;
create index if not exists payments_application on payments (application_id, paid_on);

commit;
