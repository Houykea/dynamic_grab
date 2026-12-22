-- Local test seed: 1 staff user, 2 banks, 1 EV maker, 1 suspended bank, one product and one model.
insert into auth.users values ('00000000-0000-0000-0000-000000000001');
insert into profiles values ('00000000-0000-0000-0000-000000000001','grab_staff',null,'Staff');
insert into partners(id,type,legal_name,licence_no,contact_name,contact_phone,contact_email,status,approved_by,live_enabled_at) values
 ('10000000-0000-0000-0000-000000000001','bank','Bank A','NBC-1','a','1','a@x','approved','00000000-0000-0000-0000-000000000001',now()),
 ('10000000-0000-0000-0000-000000000002','bank','Bank B','NBC-2','b','2','b@x','approved','00000000-0000-0000-0000-000000000001',null),
 ('10000000-0000-0000-0000-000000000003','ev_maker','EV Co','BR-1','c','3','c@x','approved','00000000-0000-0000-0000-000000000001',now()),
 ('10000000-0000-0000-0000-000000000004','bank','Bank S','NBC-4','s','4','s@x','suspended',null,null);
insert into loan_products(id,bank_id,name,rate_min_pct,rate_max_pct,term_months,max_amount_usd,min_months_on_grab,min_monthly_earnings_usd)
 values ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','EV loan',5,10,'{24,48}',5000,6,200);
insert into ev_models(id,maker_id,model_name,vehicle_type,price_usd,rent_per_day_usd,stock)
 values ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003','E-Tuk','tuktuk',4800,5,3);
