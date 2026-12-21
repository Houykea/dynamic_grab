-- Step 3: role checks. Lines marked 'expect error' should fail; counts show who sees what.
\set ON_ERROR_STOP 0
insert into auth.users values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000004'),('00000000-0000-0000-0000-000000000005');
insert into partners(id,type,legal_name,licence_no,contact_name,contact_phone,contact_email,status) values
 ('10000000-0000-0000-0000-000000000001','bank','Bank A','NBC-1','a','1','a@x','approved'),
 ('10000000-0000-0000-0000-000000000002','bank','Bank B','NBC-2','b','2','b@x','approved'),
 ('10000000-0000-0000-0000-000000000003','ev_maker','EV Co','BR-1','c','3','c@x','approved');
insert into profiles values ('00000000-0000-0000-0000-000000000001','grab_staff',null,'Staff'),
 ('00000000-0000-0000-0000-000000000002','partner_user','10000000-0000-0000-0000-000000000001','Bank A user'),
 ('00000000-0000-0000-0000-000000000003','partner_user','10000000-0000-0000-0000-000000000002','Bank B user'),
 ('00000000-0000-0000-0000-000000000004','partner_user','10000000-0000-0000-0000-000000000003','EV user');
-- wrong type must fail
insert into loan_products(bank_id,name,rate_min_pct,rate_max_pct,term_months,max_amount_usd) values ('10000000-0000-0000-0000-000000000003','bad',5,10,'{12}',3000);
insert into loan_products(id,bank_id,name,rate_min_pct,rate_max_pct,term_months,max_amount_usd,min_months_on_grab,min_monthly_earnings_usd) values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','EV loan',5,10,'{12,24}',3000,6,200);
insert into ev_models(id,maker_id,model_name,vehicle_type,price_usd,rent_per_day_usd,stock) values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','E-Tuk','tuktuk',2500,5,3);

-- staff registers driver
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
insert into drivers(id,user_id,grab_driver_id,full_name,phone,vehicle_type,created_by) values ('40000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000005','G1','Dara','012','tuktuk','00000000-0000-0000-0000-000000000001');
insert into income_reports(id,driver_id,months_on_grab,trips_per_month,avg_monthly_earnings_usd,rating) values ('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',14,320,420,4.8);
insert into applications(id,driver_id,loan_product_id,ev_model_id,income_report_id,loan_amount_usd,term_months,daily_payment_usd) values ('60000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000001',2500,24,4.2);
select 'T1 send without consent (expect error)';
savepoint s; update applications set status='sent_to_bank'; rollback to s;
commit;

select 'T2 bank A before consent sees apps:', count(*) from (select 1) x;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
select 'bankA apps', count(*) from applications; select 'bankA drivers', count(*) from drivers; commit;

-- driver ticks consent
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000005',true);
select 'driver sees own apps', count(*) from applications;
insert into consents(application_id,consent_text,given_via) values ('60000000-0000-0000-0000-000000000001','I agree to share my Grab income report with Bank A','driver_app');
select 'T3 driver tries to edit own driver row (expect 0 rows)'; update drivers set full_name='X'; 
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
update applications set status='sent_to_bank'; select 'T4 staff sent', status, sent_at is not null from applications; commit;

begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
select 'T5 bankA apps/drivers/income/docs', (select count(*) from applications),(select count(*) from drivers),(select count(*) from income_reports),(select count(*) from driver_documents);
update applications set status='approved', offered_rate_pct=7.5, payout_date='2027-01-10'; 
select 'T6 bankA tries loan_amount change (expect error)'; savepoint s; update applications set loan_amount_usd=1; rollback to s;
commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
select 'T7 bankB sees', (select count(*) from applications),(select count(*) from drivers); commit;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',true);
select 'T8 maker sees', (select count(*) from applications),(select count(*) from drivers),(select count(*) from income_reports);
insert into handovers(application_id,handover_date,plate_number) values ('60000000-0000-0000-0000-000000000001','2027-01-15','PP-1234');
commit;
select 'T9 after handover', a.status, m.stock from applications a join ev_models m on m.id=a.ev_model_id;
select 'T10 audit rows', count(*) from audit_log;
begin; set local role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
select 'T11 staff delete audit (expect error)'; savepoint s; delete from audit_log; rollback to s; select 'staff reads audit', count(*) from audit_log; commit;
begin; set local role anon; select 'T12 anon drivers (expect error)'; select count(*) from drivers; rollback;
