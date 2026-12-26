# ADR: Host the indexer, history API and keeper on the OVH server

- Status: Accepted
- Date: 2026-12-26
- Decided by: Signor1, 2026-12-26 ("stop solva and then deploy usance service"; no domain, "find a way around this and do it")

## In plain words

The services that run all the time, the keeper that moves auctions along and the indexer and API that keep the history, now run in Docker on our OVH server, where Solva used to run. We have no domain name, so the API is served over HTTPS at the server's IP address, with a free six-day certificate for the address itself that renews on its own. The website does not read the API yet; that switch is its own decision.

## Context

- [ADR-2026-12-23-web-app](ADR-2026-12-23-web-app.md) left hosting open. The keeper, indexer and API are built and tested ([keeper](ADR-2026-12-22-keeper.md), [indexer](ADR-2026-12-21-indexer.md), [API](ADR-2026-12-22-api.md)).
- The VPS (2 vCPU, 3.7 GB, x86_64) ran Solva's compose project and Strimz's two containers. Caddy on the host serves Strimz's two hostnames on ports 80 and 443.
- The maintainer has no domain and does not want to buy one. The site is on Vercel.

## References read

| Source                                                                                   | What we adopt                                                           | What we change and why |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------- |
| Let's Encrypt, "6-day and IP address certificates are generally available" (15 Jan 2026) | Certificates for an IP address, which must use the `shortlived` profile | Nothing                |
| Caddy docs, `tls` directive, `issuer acme { profile }`; Caddy 2.11.9 on the server       | The profile setting; Caddy obtains and renews the certificate           | Nothing                |
| Docker docs, daemon `live-restore` (reloadable) and `json-file` log options              | Restart the daemon without stopping containers; bounded logs            | Nothing                |
| `.github/workflows/ci.yml`                                                               | `postgres:18.7` pinned by digest, the version the tests use             | Nothing                |

## Options

1. **Plain HTTP on the IP.** No certificate, but the history could be altered in transit and the browser cannot call it from an HTTPS page.
2. **A free hostname that maps to the IP** (for example sslip.io). Works, but its certificates share one rate limit with every other user of that name.
3. **A certificate for the IP address itself.** Chosen: real HTTPS, no domain, renewed by the Caddy already on the server.

## Decision

1. One compose project, `usance`: Postgres 18.7, the indexer, the API and the keeper, images built for `linux/amd64` from one multi-stage Dockerfile (`deploy/ovh/`), each with a memory limit and a sparse healthcheck.
2. The API reads Postgres as `usance_api`, a role that can only `SELECT` and whose transactions are read-only; the indexer writes as `usance_indexer`. Passwords and the keeper's key are made on the server, kept in mode-600 files and never printed.
3. The API listens on `127.0.0.1:8083`; Caddy serves it at `https://148.113.179.65` with the `shortlived` profile. CORS allows only the site's origin.
4. The keeper signs from a new Testnet account funded by Friendbot, with no role on any contract.
5. Solva's compose project is stopped, not removed, so its data stays. Strimz's containers and Caddy sites are not changed.
6. The Docker daemon gets `live-restore` and log rotation. It had grown to 1.9 GB over 32 days; with `live-restore` on, it was restarted without stopping any container.

## Consequences

- The site's `/live` page lists the keeper, indexer and API as live.
- The pages still read the contracts ([ADR-2026-12-26-guest-data-pages](ADR-2026-12-26-guest-data-pages.md)). Moving them to the API, with TanStack Query in the browser, is the next record.
- If the server's IP changes, the certificate and the address change with it.
- Adding the Usance site meant editing the Caddyfile Strimz shares; the change was one new block, validated before a graceful reload, with a dated backup beside it.

## Open items

- Backups: decided in [ADR-2026-12-26-database-backups](ADR-2026-12-26-database-backups.md).
