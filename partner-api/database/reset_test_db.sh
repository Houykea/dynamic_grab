#!/bin/sh
# Rebuild the local test database "evp_test": Supabase stubs, schema, rent and steps, driver side, test seed.
# Run before the NestJS tests (cd ../nest && npm test).
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
export PGPASSWORD=${PGPASSWORD:-postgres}
psql -h localhost -U postgres -q -c "drop database if exists evp_test" -c "create database evp_test" >/dev/null
psql -h localhost -U postgres -d evp_test -q -v ON_ERROR_STOP=1 \
  -f "$DIR/local_test_1_supabase_stubs.sql" -f "$DIR/ev_pathway_schema.sql" \
  -f "$DIR/ev_pathway_rent_and_steps.sql" -f "$DIR/ev_pathway_driver_side.sql" \
  -f "$DIR/local_test_3_seed.sql" >/dev/null
echo "evp_test ready"
