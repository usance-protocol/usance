#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v faucet_password="$FAUCET_DB_PASSWORD" <<'SQL'
CREATE ROLE usance_faucet LOGIN PASSWORD :'faucet_password';
GRANT CONNECT ON DATABASE usance TO usance_faucet;
CREATE SCHEMA faucet AUTHORIZATION usance_faucet;
REVOKE ALL ON SCHEMA faucet FROM PUBLIC;
ALTER ROLE usance_faucet SET search_path = faucet;
ALTER ROLE usance_faucet SET statement_timeout = '5s';
SQL
