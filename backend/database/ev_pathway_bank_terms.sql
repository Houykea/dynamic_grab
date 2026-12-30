-- More of a bank's terms, so the driver app can show them: a one-time fee, a smallest loan, "from" interest,
-- loan lengths by earnings, notes and a link. answer_days may be empty when the bank does not say.
-- Run after ev_pathway_catalog_terms.sql. Safe to run again.
begin;

alter table loan_products
  add column if not exists min_amount_usd numeric(12,2) check (min_amount_usd > 0),
  add column if not exists fee_pct        numeric(5,2) check (fee_pct between 0 and 20),        -- of the loan, paid once
  add column if not exists fee_min_usd    numeric(10,2) check (fee_min_usd >= 0),
  add column if not exists rate_from      boolean not null default false,                       -- the rate starts there
  add column if not exists tenor_rules    jsonb not null default '[]',                          -- [{"from": 480, "months": [24, 36]}]
  add column if not exists notes          text[] not null default '{}',
  add column if not exists source_url     text,
  -- For terms somebody else collected from what a bank publishes. A bank's own entry keeps the defaults.
  add column if not exists rate_estimate  boolean not null default false,
  add column if not exists terms_confirmed boolean not null default true,
  add column if not exists published_kinds text[];                                              -- the vehicles the bank names

alter table loan_products alter column answer_days drop not null;

commit;
