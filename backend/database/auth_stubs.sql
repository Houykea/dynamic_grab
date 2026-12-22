-- Step 1 of a local test on plain Postgres 16: fake the Supabase auth and storage schemas.
-- Not needed on Supabase. Then run ev_pathway_schema.sql, then local_test_2_checks.sql.
do $$ begin  -- roles are shared by the whole Postgres server, so create them only once
  if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select from pg_roles where rolname = 'service_role') then
    begin create role service_role nologin bypassrls;
    exception when insufficient_privilege then create role service_role nologin;  -- hosted Postgres: we are not the superuser
    end;
  end if;
end $$;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role; grant execute on function auth.uid() to public;
create schema storage; create table storage.buckets(id text primary key, name text, public boolean);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema public, storage to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
grant all on storage.objects to authenticated;
