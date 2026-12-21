# ADR: Backend foundation

- Status: Accepted
- Date: 2026-12-21
- Decided by: Signor1, 21 Dec 2026

## In plain words

Usance needs three small programs beside the contracts: an indexer that keeps the history the network forgets after a week, a keeper that does the protocol's housekeeping, and a read-only API for the app's history and charts. They are written in plain TypeScript on the current long-term Node release, share one generated library with the web app, and keep every rule apart from the network code so it can be tested on its own. Every package is pinned to a version with no known vulnerability, and the build refuses one that has.

## Context

- PRD FR-12 to FR-14: keeper, indexer into Postgres, read-only HTTP API. `docs/architecture.md`: services in TypeScript, ports and adapters, an idempotent keeper, a rebuildable indexer, an API that never signs.
- `ADR-2026-12-21-storage-lifetime.md`: the keeper keeps every Usance instance, code entry and live shared record above 60 days.
- The maintainer chose plain TypeScript over NestJS on 21 Dec 2026, and pnpm.

Read and measured on 21 Dec 2026:

- **Node** (`nodejs.org/dist/index.json`, `nodejs/Release` schedule): Node 26 is the active long-term release since 28 Oct 2026, supported to 30 Apr 2029; Node 24, which `.nvmrc` pins, entered maintenance on 20 Oct 2026. The maintainer's machine runs 24.4.1, seven security releases behind 24.24.0.
- **pnpm**: the GitHub Advisory Database lists 18 advisories (11 high, 7 medium) affecting pnpm 10.28.2, the version `package.json` pins, among them path traversal and arbitrary file writes on install and secret exfiltration through repository config; all are fixed in 10.34.10 and absent from 12.30.1. pnpm 11 and 12 turn on `minimumReleaseAge` (one day), `blockExoticSubdeps` and `strictDepBuilds` by default and replace `ignoredBuiltDependencies`, which this repository uses, with `allowBuilds` (pnpm docs, release notes 11.0, settings).
- **TypeScript** 7.1.2 is the native compiler published as `typescript`: type checking, emit and build mode match 6.0; its JavaScript API is "not ready" (typescript-go README). 6.0.3 is the last 6.x.
- **Stellar**: the JavaScript SDK is maintained by SDF (Stellar docs, client SDKs); `@stellar/stellar-sdk` 17.5.0 needs Node 22.12 or newer and generates typed contract clients with `stellar-js generate --wasm`; the Stellar CLI marks its own TypeScript bindings deprecated in favour of it. Stellar RPC keeps events for `history-retention-window` ledgers, 120,960 by default (about seven days), reported by `getHealth`; clients deduplicate by each event's `id` (Stellar docs, getEvents, Ingest events). This closes PRD open item O-6.
- **Advisories**: none in the GitHub Advisory Database for any version below, nor for the SDK's own dependencies (`axios` 1.20.0, `commander` 14.0.3, `eventsource` 4.1.0, `bignumber.js` 11.1.4); `pnpm audit` of the current lockfile reports none.

## References read

| Source                                                       | What we adopt                                                                               | What we change and why |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ---------------------- |
| `docs/architecture.md`, Services                             | Ports and adapters; idempotent keeper; rebuildable indexer; read-only API.                  | Nothing.               |
| Stellar docs: client SDKs, getEvents, Ingest events          | The SDF JavaScript SDK; generated clients; ingest by cursor, deduplicate by `id`.           | Nothing.               |
| pnpm docs: release notes 10.16, 10.21, 10.26, 11.0; settings | Release-age delay, exotic-subdependency block, strict builds, `allowBuilds`, `trustPolicy`. | Nothing.               |
| Node release schedule                                        | Build on the active long-term release.                                                      | Nothing.               |

## Options

1. **NestJS.** Rejected by the maintainer: a container and decorator metadata for three small services, and more packages than they use.
2. **Plain TypeScript, ports and adapters, a small set of pinned libraries.** Chosen.
3. **Rust services.** Would reuse the maths crates, but the web app needs TypeScript, so the shared client would exist twice; nothing in the services needs Rust's speed.

## Decision

1. **Toolchain.**
   - Node 26 across the repository (`.nvmrc`, `engines`, CI).
   - pnpm 12.30.1, with `ignoredBuiltDependencies` moved to `allowBuilds` and `trustPolicy: no-downgrade` added to pnpm 12's defaults.
   - TypeScript 7.1.2 in strict mode, used only through `tsc`; 6.0.3 if a tool needs the compiler API.
   - Done ahead of this record at the maintainer's request on 21 Dec 2026: pnpm 10.34.10 (#25), then pnpm 12.30.1 with `allowBuilds`. pnpm 12 also locks its own binaries in `pnpm-lock.yaml` with an integrity hash per platform.
2. **Libraries,** each pinned exactly and added only in the change that first uses it:

   | Need                              | Package                                | Version         |
   | --------------------------------- | -------------------------------------- | --------------- |
   | Chain access, contract clients    | `@stellar/stellar-sdk`                 | 17.5.0          |
   | HTTP for the API                  | `fastify`, `@fastify/swagger`          | 5.12.10, 9.10.0 |
   | Validation of config and inputs   | `zod`                                  | 4.6.7           |
   | Logs                              | `pino`                                 | 10.4.0          |
   | Postgres                          | `pg`, `kysely` (typed SQL, migrations) | 8.23.1, 0.29.10 |
   | Metrics                           | `prom-client`                          | 15.1.3          |
   | Tests                             | `vitest`                               | 5.1.2           |
   | Running TypeScript in development | `tsx`                                  | 4.23.16         |

   Fastify over Hono: both are current and clean; Fastify is built for Node, validates with JSON Schema and publishes OpenAPI through its own plugin. Kysely over Drizzle and ORMs: both query libraries are still below 1.0; Kysely writes plain SQL with types and carries its own migrator.

3. **Layout.**
   - `packages/sdk`: clients generated with `stellar-js generate` from our own Wasm builds, the commitment hash, shared types; used by the services and the web app.
   - `services/indexer`, `services/keeper` and `services/api`, each with `domain/`, `ports/`, `adapters/` and `main.ts` as `docs/architecture.md` sets out. Amounts are `bigint` throughout.
4. **Indexer.**
   - Reads contract events with `getEvents` from a stored cursor and stores each once, keyed by event `id`.
   - Folds them, in order, into Postgres tables that can be rebuilt from the events alone.
   - Before catching up it reads `getHealth` and stops with an alert if its cursor has fallen behind the RPC's oldest ledger.
5. **Keeper.**
   - Idempotent jobs: clear, settle, start and restart sales, record rates, keep storage alive as the storage record sets out.
   - Each call is simulated before it is sent, and nothing is sent that the simulation refuses.
   - Signs with its own operator account, never the admin, backup or guardian.
   - Health and alerts as PRD section 13 lists.
6. **API.** Read-only, published as OpenAPI, no signing key.
7. **Supply chain.**
   - Exact pins and pnpm 12's release-age delay.
   - CI runs `pnpm audit` whenever the lockfile changes.
   - CI looks up the pinned pnpm and Node versions in the GitHub Advisory Database and fails on any advisory.
8. **Build order.**
   1. The toolchain change.
   2. `packages/sdk`.
   3. The indexer.
   4. The keeper.
   5. The API.

   Each is its own pull request, test-first, proven on Testnet.

## Built

Step 1, the toolchain (21 Dec 2026):

- Node 26 in `.nvmrc` and `engines`; pnpm 12.30.1 (#26).
- `scripts/toolchain-check.mjs` looks the pinned pnpm up in the GitHub Advisory Database and checks that the `.nvmrc` line is a long-term line before its end of life, failing when either lookup fails. Shown to fail on pnpm 10.28.2 (all 18 advisories listed), Node 25 and Node 23, and to pass on Node 22 and 26.
- CI runs it with `pnpm audit` whenever the lockfile, a `package.json` or `.nvmrc` changes, and runs everything every Monday at 06:00 UTC so an advisory published later is caught.
- README and CONTRIBUTING: Node 26 and installing pnpm directly, since Node 26 ships without corepack.

Step 2, `packages/sdk` (21 Dec 2026):

- `commitment` reproduces `contracts/auction/src/commitment.rs` byte for byte. Both sides assert one vector (`cfc52527…6b3`, from `contracts/auction/src/test/vector.rs`), and the TypeScript test also shows every input changes the hash. A flipped side byte, a little-endian number or a missing network id each fail it.
- Clients for the auction, locker, oracle guard, rate feed, claim token and timelock are generated with `stellar-js generate` from our Wasm. Regeneration is deterministic.
- Found in the generator (`@stellar/stellar-sdk` 17.5.0): it emits each contract error enum only as a value, so `Result<T, Error>` silently resolves to JavaScript's global `Error` and `Result<Price, OracleError>` does not compile. `scripts/generate.mjs` makes each enum it marks "Error Enum" `as const` and adds the matching type, the fix proposed in [stellar/js-stellar-sdk#1926](https://github.com/stellar/js-stellar-sdk/issues/1926), so each error's type carries its exact message; the generated code is otherwise unchanged. `test/errors.test-d.ts` holds that to the compiler. The silent `Error` case was added to that issue on 21 Dec 2026.
- The generated code does not mark type-only imports or overrides, so the SDK package turns off `verbatimModuleSyntax` and `noImplicitOverride`; `strict`, `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes` stay on and pass. It adds the `dom` library for `TextEncoder` and `crypto`, which Node and browsers both provide.
- Preflight gains a TypeScript step and, in full, the regeneration check. CI runs TypeScript only for changed packages and their dependents (`pnpm --filter "...[base]"`), and regenerates the clients whenever a contract or the SDK changes.

## Consequences

- One language and one generated client for the services and the app; the rounding rules stay in the contracts, which the keeper asks by simulation.
- New dependencies are a day old at least before they can be installed.
- Node 26 changes the local requirement: the maintainer installs Node 26.
- Postgres and three processes must run somewhere.

## Open items

- Where the services and Postgres run.
- The keeper's operator account and its funding for Mainnet.
