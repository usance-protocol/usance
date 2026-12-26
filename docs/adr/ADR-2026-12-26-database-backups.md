# ADR: Nightly encrypted backups of the Usance database

- Status: Accepted
- Date: 2026-12-26
- Decided by: Signor1, 2026-12-26 (first deferred, then "reuse solva or strimz backup setup if possible" and "you can do the backup")

## In plain words

The indexer's database is the only full copy of Usance's history: orders, ended sales and transactions. Stellar's public RPC keeps events for seven days, so anything older cannot be fetched again if the database is lost. Every night the database is copied, encrypted so that only the holder of a key kept off the server can read it, and uploaded to Cloudinary, where the server can add copies but never change or delete old ones. Every week a copy is restored into a throwaway database to prove it works.

## Context

- [ADR-2026-12-26-ovh-hosting](ADR-2026-12-26-ovh-hosting.md) left backups open. The database runs in the `usance` compose project as Postgres 18.7.
- The RPC's retention window is 120,960 ledgers, about seven days (`getHealth`, 26 Dec 2026). The contracts keep current state, not past orders or ended sales.
- Strimz, on the same server, already runs a nightly encrypted backup at 02:00 UTC. The maintainer asked to reuse Solva's or Strimz's setup. Solva has none.

## References read

| Source                                                                                                                                    | What we adopt                                                                                                                                                                                                                                                                   | What we change and why                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/usr/local/sbin/strimz-backup` and its systemd units on the server (read with secrets redacted), Strimz's ADR-2026-11-23-nightly-backups | The whole design: `pg_dump --format=custom` in the container, the dump's table list checked, `age` to a public recipient, upload through an unsigned Cloudinary preset that cannot overwrite or delete, size and delivery-type checks on the answer, a hardened oneshot service | Usance's own container, database user, tables and object names; the healthcheck ping is optional, because sharing Strimz's would let a Usance success hide a Strimz failure |
| PostgreSQL 18 docs, `pg_dump` and `pg_restore`                                                                                            | The custom format: compressed and consistent without stopping writes                                                                                                                                                                                                            | Nothing                                                                                                                                                                     |
| Stellar RPC `getHealth` on Testnet                                                                                                        | The seven-day window that makes the database irreplaceable after a week                                                                                                                                                                                                         | Nothing                                                                                                                                                                     |

## Options

1. **Copies on the server only.** Protects against a bad migration, not against losing the server.
2. **A full-history RPC to refetch from.** Ties recovery to an outside provider and still takes time.
3. **Strimz's design, copied for Usance.** Chosen: proven on this server, encrypted, and the server cannot destroy past copies.

## Decision

1. **Nightly at 03:30 UTC** (`usance-backup.timer`, clear of Strimz's 02:00): `usance-backup` dumps the database as `usance_owner`, checks the dump lists the `events`, `auctions`, `orders`, `sales`, `series` and `kysely_migration` tables, encrypts it with `age`, and uploads `usance-backups/testnet/usance-<UTC time>.dump.age` to Cloudinary. It fails if the uploaded size differs or delivery is not authenticated.
2. **Settings** in `/etc/usance-backup.env` (root, mode 600): the Cloudinary cloud, the unsigned upload preset and the `age` recipient, copied once from Strimz's settings file, which is left unchanged; `HC_PING_URL` is empty until a Usance check exists.
3. **Weekly restore test** on Sundays at 04:15 UTC (`usance-backup-verify.timer`): a fresh dump is restored into a throwaway Postgres container with no network, and each table's row count is compared with the live database. The container is removed afterwards.
4. **Scripts and units** live in `deploy/ovh/backup/`; `deploy/ovh/deploy.sh` installs them with `backup/install.sh`.

## Consequences

- Run by hand on 26 Dec 2026: the backup uploaded 79,068 encrypted bytes; the restore test restored 194 events, 16 auctions, 9 orders, 0 sales and 2 series, each equal to the live count.
- The same `age` key decrypts Strimz's and Usance's backups; whoever holds it holds both.
- A failure shows in `systemctl --failed` and the journal. Without a ping URL nothing alerts by itself.
- Restoring: download the newest `.dump.age` from Cloudinary, `age -d -i <key> <file> > usance.dump`, then `pg_restore` into an empty database and start the indexer against it.

## Open items

- A healthchecks.io check for Usance, so a missed or failed night alerts someone.
