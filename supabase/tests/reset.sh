#!/bin/bash
# Rebuilds a throw-away local Postgres database "lt" with Supabase stand-ins and
# applies every migration in supabase/migrations in order.
# Tested on Ubuntu 24.04 + PostgreSQL 16 (run as root; uses `su postgres` + stdin).
set -euo pipefail
DIR="$(cd "$(dirname "$0")" && pwd)"
pg_ctlcluster 16 main status >/dev/null 2>&1 || pg_ctlcluster 16 main start
sleep 2
PG_ENV="PGOPTIONS=-c client_min_messages=warning"
sudo -u postgres env "$PG_ENV" psql -v ON_ERROR_STOP=1 -q -c "drop database if exists lt"
sudo -u postgres env "$PG_ENV" psql -v ON_ERROR_STOP=1 -q -c "create database lt"
echo "== applying 00_supabase_stub.sql"
sudo -u postgres env "$PG_ENV" psql -d lt -v ON_ERROR_STOP=1 -q < "$DIR/00_supabase_stub.sql"
for f in "$DIR"/../migrations/*.sql; do
  echo "== applying $(basename "$f")"
  sudo -u postgres env "$PG_ENV" psql -d lt -v ON_ERROR_STOP=1 -q < "$f"
done
