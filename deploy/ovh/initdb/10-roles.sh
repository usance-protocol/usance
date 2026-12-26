#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v indexer_password="$INDEXER_DB_PASSWORD" -v api_password="$API_DB_PASSWORD" <<'SQL'
CREATE ROLE usance_indexer LOGIN PASSWORD :'indexer_password';
CREATE ROLE usance_api LOGIN PASSWORD :'api_password';
GRANT CONNECT ON DATABASE usance TO usance_indexer, usance_api;
GRANT USAGE, CREATE ON SCHEMA public TO usance_indexer;
GRANT USAGE ON SCHEMA public TO usance_api;
ALTER DEFAULT PRIVILEGES FOR ROLE usance_indexer IN SCHEMA public GRANT SELECT ON TABLES TO usance_api;
ALTER ROLE usance_api SET default_transaction_read_only = on;
ALTER ROLE usance_api SET statement_timeout = '2s';
SQL
