# Contributing

## Before you start

Read, once and in full:

- [`docs/prd/repo-auction-market.md`](docs/prd/repo-auction-market.md): what is being built and which production systems each mechanism follows.
- [`docs/architecture.md`](docs/architecture.md): where each kind of code lives.
- [`docs/engineering-standards.md`](docs/engineering-standards.md): the coding bar.
- [`AGENTS.md`](AGENTS.md): the working rules. Written for AI agents; the lifecycle applies to everyone.

## Set up

```bash
npm install -g pnpm   # once; pnpm then runs the version pinned in package.json
pnpm install          # installs tooling and the git hooks
pnpm test
```

Use the Node.js line in `.nvmrc` (26). Node 26 no longer ships corepack, so pnpm is installed directly.

Rust and the `wasm32v1-none` target install themselves from `rust-toolchain.toml` on first use. Install the Stellar CLI at the version in the README. The tests need it: they deploy the claim token from its built Wasm, so `pnpm test` and `pnpm lint` build that contract first.

## Making a change

1. **Decide.** Non-trivial work needs an ADR in `docs/adr/`, accepted by a maintainer before code is written. See [`docs/adr/README.md`](docs/adr/README.md).
2. **Branch.** `git switch -c <type>/<short-description>` from an up-to-date `main`.
3. **Build test-first.** For a bug, write the failing test before the fix.
4. **Remove what you replace.**
5. **Verify.** `./scripts/preflight.sh`, then use the change.
6. **Open a pull request** against `main` and fill in the template.

## Contract clients

`packages/sdk/src/generated` holds TypeScript clients generated from the contracts' Wasm with the Stellar JavaScript SDK. After changing a contract's interface, run `pnpm build` and then `pnpm --filter @usance/sdk run generate`, and commit the result. Do not edit those files by hand: CI and the full preflight regenerate them and fail on any difference.

## Postgres

The indexer and its tests need PostgreSQL 18. On macOS: `brew install postgresql@18 && brew services start postgresql@18`; elsewhere, the official image (`docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:18`). The tests create and drop a throwaway database on the server named by `USANCE_TEST_DATABASE_URL`; the preflight uses `postgres://localhost:5432/postgres` when it is unset and stops if the server is not reachable.

## Indexer

- `services/indexer/test/fixtures/vault.json` is written by `contracts/lend_vault/src/test/indexer.rs` the same way: refresh it with `USANCE_WRITE_FIXTURE=1 cargo test -p usance-lend-vault indexer`.
- `services/indexer/test/fixtures/lifecycle.json` and `services/keeper/test/fixtures/storage.json` are written by the Rust test `contracts/auction/src/test/indexer.rs`: a full market run, its events and the contracts' final state. After changing a contract or that test, run `USANCE_WRITE_FIXTURE=1 cargo test -p usance-auction indexer` and commit both files; the test fails while either is out of date. The keeper's rent test checks its storage keys against the second.
- Run it: `pnpm --filter @usance/indexer run build`, then `pnpm --filter @usance/indexer start` with the variables in `services/indexer/src/config.ts`. `GET /health` answers 503 when it has stopped or fallen behind.
- `pnpm --filter @usance/indexer run rebuild` empties the tables and folds them again from the stored events.
- `pnpm --filter @usance/indexer run e2e:testnet` also runs the lend vault and automatic reveal: a saver deposits and queues a sealed offer, the keeper commits it, reveals it and a sealed direct order from drand, collects the vault's order and redeems its claims, and the saver withdraws. Accounts get USDC from Blend's Testnet faucet; the API runs beside the keeper.
- `pnpm --filter @usance/indexer run e2e:testnet` runs a whole market on the Testnet deployment with the keeper running beside it: new accounts, a market and a two-slot calendar added through the timelock (the keeper opens both auctions), a one-off auction created through the timelock, commits, reveals, a cancelled order, a repayment and redemptions by the users, and clearing, rate records, settlement, refunds and the liquidation by the keeper alone. The indexer follows and is compared with the chain at the end. It takes a little over a day (the shortest loan is one day), saves its progress in `~/.config/usance/testnet/e2e/state.json`, logs the keeper to `keeper.log` beside it, and resumes where it stopped. On a fresh deployment, set `USANCE_E2E_START_LEDGER` to the ledger of the deployment's first transaction, so the indexer folds the markets and calendars added before the run. It signs admin actions with the Testnet keys `scripts/testnet/deploy.sh` created, and takes USDC from Blend's faucet and issues the tUSDM1 stand-in as collateral, because Testnet's CETES market has almost no sellers.
- Testnet deployment runs in five steps, each through the timelock where it changes the protocol: `scripts/testnet/deploy.sh` (contracts, roles, USDC and CETES prices), `deploy-vault.sh` (checks Blend's Testnet v2.1 pool runs the Wasm the vault is tested against, deploys the vault, sets its cap), `stand-ins.sh` (tUSDY, tBENJI and tUSDM1, the Testnet value feed and their price sources), `rate-feed.sh` (the term-rate feed over every listed collateral) and `markets.sh` (twelve markets and calendars). Usance's Testnet USDC is Blend's test USDC (`ADR-2026-12-25-testnet-blend-pool.md`).
- Deploy with the Stellar CLI version the README pins. The CLI writes its own version into every Wasm it builds, so another version changes every hash and uploads every contract again, which during a Testnet rent spike can cost thousands of XLM each. `USANCE_KEEP_LEDGERS` sets how far `deploy.sh` extends the new contracts (120 days by default; `0` skips it when Testnet rent is too dear, in which case extend whatever the run needs before using it).

## Keeper

- Run it: `pnpm --filter @usance/keeper run build`, then `pnpm --filter @usance/keeper start` with the variables in `services/keeper/src/config.ts`. `USANCE_KEEPER_SECRET_FILE` names a file holding the operator's secret key; the keeper refuses a file that group or others can read, and a key that is the admin of, or holds any role in, a Usance contract. `GET /health` answers 503 with the reasons when a job stays due, the guard refuses a price, the operator runs low or cannot pay 30 more days of rent, or a cycle fails. Every `USANCE_KEEPER_RENT_EVERY_LEDGERS` (720) it extends every Usance instance, its code and every live shared record with under 60 days left to 120 days, spending at most `USANCE_KEEPER_RENT_CEILING` stroops per transaction.
- `pnpm --filter @usance/web run e2e:testnet` drives the Desk's own transaction builders, previews and network code on the Testnet deployment, with a test keypair in place of a browser wallet: it funds a lender and a borrower (Blend's faucet, the tUSDM1 stand-in issuer from the `usance-tusdm1-issuer` key), places a sealed lending order and a borrowing order with the previewed minimum collateral, checks each balance moved by exactly the preview, checks the contract refuses one unit less collateral and an order below the minimum with the Desk's own wording, and cancels an order for a full refund. Its keys stay in the system's temporary folder. `e2e/lifecycle.testnet.test.ts` then runs the rest of the Desk's actions on Testnet: adding and withdrawing collateral, a refused over-repayment, a partial and a full repayment that returns the collateral (it needs the borrower's order to have cleared into a loan), a vault deposit, a queued and cancelled offer, a full withdrawal and the BLND claim, a purchase from an open collateral sale after the price-step guard, adding an asset to a new wallet, and a brand-new account taking collateral from the deployed faucet (one grant per network a day, so it uses up today's grant for your network). `e2e/reveal.testnet.test.ts` has two steps: while an auction takes orders it seals an offer to reveal by hand beside a borrower who reveals automatically, then, once reveals open, it reveals the offer with the Desk's own builder and checks the recorded rate.
- `pnpm --filter @usance/keeper run e2e:local` runs two keepers with separate accounts against a local Stellar network and fails unless every call lands exactly once, and checks that a calendar's auction is never opened while the guard has no price; then it pays rent once and checks every shared record has at least 60 days left, the ones that were due 120, users' orders untouched, and that a second pass extends nothing. It needs the network running (`./scripts/local-network.sh up`, then `down`) and the contracts built (`pnpm build`). The full preflight does all of this and needs Docker.

## Agent tools

- Build: `pnpm --filter @usance/agent-tools build`. `node packages/agent-tools/dist/main.js` starts the MCP server over standard input and output; its settings are read in `packages/agent-tools/src/settings.ts` and listed on the docs page [Usance for AI agents](https://usance-p.vercel.app/docs/testnet/agents).
- `USANCE_AGENT_E2E=1 pnpm --filter @usance/agent-tools exec vitest run --disableConsoleIntercept test/agent.testnet.test.ts` runs the tools against Testnet: it finds an auction taking orders, commits a sealed lend order, checks the API records it, cancels it and commits another for the keeper to reveal. It needs an auction taking orders (each day from 14:00 UTC).
- `USANCE_AGENT_ACCOUNT_E2E=1 pnpm --filter @usance/agent-tools exec vitest run --disableConsoleIntercept test/account.testnet.test.ts` creates an agent lender account, grants an agent, has the agent lend through the tools and checks each refusal the account must make, by its OpenZeppelin error code.
- `scripts/testnet/agent-policies.sh` builds OpenZeppelin's account and policy examples from the pinned commit, uploads the account code, deploys both policies and extends them `USANCE_KEEP_LEDGERS` ahead.

## API

- Run it: `pnpm --filter @usance/api run build`, then `pnpm --filter @usance/api start` with the variables in `services/api/src/config.ts` and `DATABASE_URL` pointing at the indexer's database (a role with `SELECT` only in deployment). It answers `GET` under `/v1`, takes `POST /v1/faucet` for the Testnet collateral faucet, and publishes its OpenAPI document at `/openapi.json`; `GET /health` answers 503 when the database is unreachable.
- Its read connections are read-only and cut off any statement after two seconds; the faucet writes only its own `faucet.grants` table through a separate role, and signs with the faucet distributor's key, which can pay out stand-ins and approve tBENJI holders but cannot issue tokens; `USANCE_API_ORIGINS` lists the origins allowed to call it from a browser.
- Its tests fill a throwaway database by folding the recorded market run with the indexer's own code, and compare every answer with the contracts' values in that recording.

## Brand and design

- Logo files, the reveal, tokens and fonts live in `brand/`; its README has the rules. Use the files as they are: the wordmark is outlines, and the SVGs are the source.
- Interfaces follow `docs/design-system.md`: radius 0, no shadows or gradients, tabular figures with units. Metadata for the web app follows `docs/web-metadata.md`.

## Web app

- `apps/web`, Next.js 16.5 with the App Router, Cache Components and the React Compiler. Copy `apps/web/.env.example` to `apps/web/.env.local`, then `pnpm --filter @usance/web dev`.
- Every figure on the site is read from the Testnet contracts through Stellar RPC (`USANCE_RPC_URL`, Stellar's public Testnet RPC when unset). The contract addresses live in one module, `apps/web/src/config/testnet.ts`, shared by What is live, the market and the docs; update it with each redeployment. There is no sample data: a section with nothing on chain yet says so, and one the RPC cannot reach says that instead.
- The clearing simulator on How it works uses `apps/web/src/features/auction/clearing.ts`, a port of `contracts/libs/clearing` tested on the contract's own cases; change both together.
- The home page's loan diagram plays `apps/web/src/features/landing/scenario.ts`; its amounts are tested against the contract's repayment, fee and collateral maths.
- `node scripts/check-radius.mjs` fails on any `rounded-` class or non-zero border radius; the preflight and CI run it with `pnpm -r run lint`.
- Fonts come from `brand/fonts` as WOFF2 (lossless compression of the OFL files, so the names stay); the brand tokens are imported from `brand/tokens/tokens.css`.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/), checked by the `commit-msg` hook.

```
<type>(<optional scope>): <summary in the imperative, lower case, no full stop>
```

Types: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `revert`.

One logical change per commit. AI tools never co-author a commit; the hook rejects attribution lines.

## Quality gates

| When         | What runs                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| commit       | Prettier, `cargo fmt`, comment rules, commit lint                                                                                                                                    |
| push         | `./scripts/preflight.sh --fast`                                                                                                                                                      |
| pull request | The preflight gates for the files the change touches, plus a secret scan of its commits; documents alone run none ([ADR](docs/adr/ADR-2026-12-21-ci-scope.md))                       |
| weekly       | Everything, plus `pnpm audit` and `scripts/toolchain-check.mjs`, which fails on any GitHub advisory against the pinned pnpm or a Node line that is not a supported long-term release |

Do not bypass hooks with `--no-verify`. If a hook is wrong, fix the hook in its own pull request.

## Dependencies

Add a crate or package only in the change that uses it, at an exact version, with the reason in the pull request.

When an advisory reaches a package we only get through another one, and that one has no fixed release yet, pin the patched version in `overrides` in `pnpm-workspace.yaml`, scoped to the exact parent version (`"@stellar/stellar-sdk@17.5.0>axios"`). The override stops matching when the parent is upgraded; delete it then.

## Working with AI agents

As the person driving an agent, you are responsible for its output: you accept or reject its ADRs, you review and run what it wrote, and you make the commit.

## Security

Do not open a public issue for a vulnerability. Follow [`SECURITY.md`](SECURITY.md).
