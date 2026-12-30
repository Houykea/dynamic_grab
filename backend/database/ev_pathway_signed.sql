-- A loan: the day the driver signed at the bank. The EV is handed over only after that.
-- Also marks a request the driver cancelled after the bank's yes, before signing.
-- Run after ev_pathway_ended.sql. Safe to run again.
alter table applications add column if not exists signed_on date;
alter table applications add column if not exists driver_cancelled boolean not null default false;
