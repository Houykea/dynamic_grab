-- A rental or rent to buy that stopped because the driver gave the EV back.
-- Run after ev_pathway_payments.sql. Safe to run again.
alter table applications add column if not exists ended_on date;
