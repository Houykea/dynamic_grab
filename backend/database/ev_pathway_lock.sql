-- Only the server may read or change the data. Runs on every start, after the other files.
-- Supabase puts a public web API on top of the database, for the roles anon and authenticated. This closes it.
begin;

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;

-- A second lock: with row level security, a role that is given a table by mistake still sees no rows.
-- The same for our functions, which anyone may call by default.
do $$
declare x record;
begin
  for x in select format('%I.%I', schemaname, tablename) as name from pg_tables where schemaname = 'public' and not rowsecurity loop
    execute 'alter table ' || x.name || ' enable row level security';
  end loop;
  for x in
    select p.oid::regprocedure as name from pg_proc p
     where p.pronamespace = 'public'::regnamespace and pg_get_userbyid(p.proowner) = current_user
       and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))
  loop
    execute 'revoke execute on function ' || x.name || ' from public, anon, authenticated';
  end loop;
end $$;

commit;
