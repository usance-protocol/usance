# Usance services on the OVH server

The indexer, the history API, the keeper and their Postgres run as one Docker Compose project, `usance`, on the OVH VPS. The decision is [ADR-2026-12-26-ovh-hosting](../../docs/adr/ADR-2026-12-26-ovh-hosting.md).

| Service    | Image                             | Reaches                                                                                                                                |
| ---------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `postgres` | `postgres:18.7`, pinned by digest | Only the other containers                                                                                                              |
| `indexer`  | `usance-indexer:<tag>`            | Stellar Testnet RPC; writes Postgres                                                                                                   |
| `api`      | `usance-api:<tag>`                | Postgres as a read-only role, plus the faucet's own role for its `faucet` schema; Horizon for the faucet; `127.0.0.1:8083` on the host |
| `keeper`   | `usance-keeper:<tag>`             | Stellar Testnet RPC, the API, drand                                                                                                    |

The host's Caddy serves the API at `https://148.113.179.65` with a Let's Encrypt certificate for the IP address (the `shortlived` profile, renewed by Caddy). No domain is needed.

## Deploy

From the repository root, with Docker on your machine:

```sh
USANCE_OVH_HOST=ubuntu@<server address> ./deploy/ovh/deploy.sh
```

It builds the three images for `linux/amd64`, loads them on the server, copies `compose.yml` and `initdb/`, writes the image tag into the server's `.env` and runs `docker compose up -d`.

## First run on a new server

Secrets are made on the server and never leave it.

1. `~/usance/.env` (mode 600) holds `USANCE_TAG`, `USANCE_START_LEDGER` (a ledger before the contracts were deployed and inside the RPC's seven-day window), `USANCE_API_ORIGINS` (the site's origin) and four random passwords: `POSTGRES_PASSWORD`, `INDEXER_DB_PASSWORD`, `API_DB_PASSWORD`, `FAUCET_DB_PASSWORD` (`openssl rand -hex 24` each).
2. `~/usance/secrets/keeper` (mode 600, owned by uid 1000) holds the keeper's Stellar secret key. Make it with the keeper image so it is never printed, then fund its public key with Friendbot. The keeper's account is an operator only: never the admin, backup or guardian.
3. The faucet ([ADR-2026-12-26-testnet-faucet](../../docs/adr/ADR-2026-12-26-testnet-faucet.md)): add `FAUCET_DB_PASSWORD` to `.env` (`openssl rand -hex 24`) and make `~/usance/secrets/faucet` (mode 600, uid 1000) with the API image so the distributor's secret is never printed. On a database that already exists, run `initdb/11-faucet.sh` once through `docker compose exec postgres` to create the `usance_faucet` role and `faucet` schema. After the first start (the API funds the distributor and opens its trustlines), run `scripts/testnet/faucet.sh <distributor public key>` from the machine holding the stand-in issuer keys.
4. Add the site to `/etc/caddy/Caddyfile`, run `caddy validate`, then `systemctl reload caddy`:

   ```
   148.113.179.65 {
   	tls {
   		issuer acme {
   			profile shortlived
   		}
   	}
   	reverse_proxy 127.0.0.1:8083
   }
   ```

## Run

- Faucet: the API logs `faucet on: distributor G…` at start; grants are rows in `faucet.grants`. Top the float up with `scripts/testnet/faucet.sh`.
- Status: `sudo docker compose ps` in `~/usance`. Logs: `sudo docker compose logs -f <service>`.
- Health: `curl https://148.113.179.65/health`; the indexer's lag is in its own `/health` inside the container.
- The Docker daemon runs with `live-restore` and rotated logs (`/etc/docker/daemon.json`), so restarting it does not stop any container.
- The server also runs Strimz. Leave its containers and its Caddy sites alone.

## Backups

Nightly at 03:30 UTC the database is dumped, encrypted with `age` and uploaded to Cloudinary; every Sunday at 04:15 UTC a fresh dump is restored into a throwaway container and its row counts checked ([ADR-2026-12-26-database-backups](../../docs/adr/ADR-2026-12-26-database-backups.md)). The design is Strimz's, copied with its own settings file.

- First install: `USANCE_BACKUP_REUSE_FROM=/etc/strimz-backup.env` on the first `deploy.sh` run copies the Cloudinary cloud, upload preset and `age` recipient into `/etc/usance-backup.env`. Strimz's file is only read.
- Run now: `sudo systemctl start usance-backup.service` or `usance-backup-verify.service`; read `journalctl -u usance-backup`.
- Restore: download the newest `usance-backups/testnet/*.dump.age`, run `age -d -i <key file> <dump> > usance.dump`, `pg_restore` it into an empty database, then start the indexer against that database.
- Alerts: set `HC_PING_URL` in `/etc/usance-backup.env` to a healthchecks.io check for Usance.
