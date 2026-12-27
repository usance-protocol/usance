# ADR: A Testnet faucet for the stand-in collateral

- Status: Accepted
- Date: 2026-12-26
- Decided by: Signor1, 2026-12-26

## In plain words

Testers can get test USDC from Blend and test XLM from Friendbot, but nobody outside the team can get the collateral that borrowing needs. We will add a "Get test collateral" button to the Desk's Testnet guide. It first adds any missing assets to the tester's wallet (one signature), then the Usance API sends 1,000 tUSDY, 1,000 tBENJI and 1,000 tUSDM1, approving the tBENJI holding on the way. Each address can do this once a day. The API never holds the issuers' main keys, so a leak would expose only a capped float of test tokens.

## Context

- Borrowing on the Desk needs collateral. Testnet's CETES market has almost no sellers: on 26 Dec 2026, 100 test XLM bought 0.0386 CETES (Horizon `paths/strict-send`), and the smallest order is 10 USDC.
- The three stand-ins (`scripts/testnet/stand-ins.sh`) are ours: tUSDY (revocable, clawback), tBENJI (approval required, revocable, clawback) and tUSDM1 (no flags). Today only someone holding their issuer keys can send them, which the maintainer did by hand on 26 Dec 2026.
- tBENJI is approval required on purpose, as the real BENJI is permissioned. The Desk's new "Add to wallet" button creates the trustline, but the holder cannot receive tBENJI until the issuer approves it (Horizon reported `op_not_authorized`, then `is_authorized: false` on the trustline).
- PRD: testers must be able to run the whole lifecycle on Testnet without asking the team.

## References read

| Source (file and function, or document section)                                                                                | What we adopt                                                                                                                                                               | What we change and why                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `scripts/testnet/stand-ins.sh`                                                                                                 | The three issuers, their flags, and the codes                                                                                                                               | The issuers stay as they are; a separate distributor account holds the faucet's float                                    |
| Stellar docs, "Set trustline flags" and account thresholds (SetTrustLineFlags is a low-threshold operation; Payment is medium) | A distributor key added to the tBENJI issuer as a signer of weight 1, with the low threshold at 1 and medium and high above it, can approve holders but cannot issue or pay | None                                                                                                                     |
| Blend's Testnet faucet (`getAssets` endpoint, used by `e2e/harness.ts`)                                                        | One button that returns a transaction for the user, and a per-address limit                                                                                                 | Ours pays from the server instead of returning a transaction to sign, because the payer is our distributor, not the user |
| `services/api` (Fastify, Postgres on OVH)                                                                                      | The faucet lives in the API already serving the Desk over TLS, with its Postgres for the daily limit                                                                        | None                                                                                                                     |
| `features/desk/wallet/trustline.ts` (`addTrustline`)                                                                           | The client builds the trustline transaction and the wallet signs it                                                                                                         | One transaction adds every missing asset, one `changeTrust` operation each                                               |

## Options

1. **A route on the Usance API (OVH), paying from a distributor account.** The API holds one distributor key in its server environment. The distributor is funded once by the issuers with a large float. It pays each request and, as a low-weight signer on the tBENJI issuer, approves the tBENJI trustline in the same transaction. Postgres records each address and IP for the daily limit.
2. **A server action in the Next.js app on Vercel.** Same flow, with the key in Vercel's environment. Rate limiting needs a store the app does not have, and the key would sit in a second place beside the API.
3. **An on-chain faucet contract made admin of each stand-in's asset contract.** No server key at all: `mint(to)` with `to.require_auth()` and a per-address cooldown in contract storage. It adds a new contract to deploy, test and audit, moves the admin of three asset contracts away from their issuers, and still needs a separate classic transaction for the trustlines.
4. **Keep sending by hand.** Testers wait for the team.

## Decision

Option 1.

- **Client (Desk, `/desk/testnet`):** a "Get test collateral" step. With a wallet connected, it reads the account's trustlines. If any of tUSDY, tBENJI or tUSDM1 is missing, it builds one transaction with a `changeTrust` per missing asset and the wallet signs it, then it calls the faucet. Progress shows in the same step list and toast as every Desk transaction. Holdings awaiting approval show as "Awaiting approval", not as a zero balance.
- **API:** `POST /v1/faucet` with `{ address }`. It validates the address, refuses unless every stand-in trustline exists, applies the limit (one grant per address and per IP each 24 hours, recorded in Postgres), then submits one transaction: approve the tBENJI trustline if needed (operation source: the tBENJI issuer, signed by the distributor), then three payments of 1,000 from the distributor. It answers with the transaction hash, and with a plain reason when refused.
- **Keys:** the distributor secret is created on the server and stored only in the API container's environment; it is never printed or committed. The issuers send the distributor a float of 1,000,000 of each stand-in once, and the tBENJI issuer adds the distributor as a signer of weight 1 with thresholds low 1, medium 2, high 2. The issuer keys stay off the server.
- **Copy:** the Testnet guide's collateral paragraph replaces "open an issue on GitHub" with the button.

## Consequences

- A leaked distributor key exposes at most the float of test tokens and the power to approve tBENJI holders. It cannot issue new tokens. The float is topped up by hand from the issuers.
- Unlimited stand-ins would let one tester borrow every lender's Testnet USDC. The daily limit and the 1,000 grant bound that; the limit can be lowered without a redeploy through an environment variable.
- One more write endpoint on the API: it needs input validation, the rate limit, a body size limit and logs that never contain keys.
- Tests: an API test with a fake chain for validation, the daily limit and the missing-trustline refusal; a Testnet end-to-end run that takes a brand-new account through Friendbot, the trustline transaction and the faucet, and checks 1,000 of each arrived and tBENJI is approved. Strimz is untouched: the change is in the Usance API container only, and both Strimz health checks are taken before and after the deploy.

## Open items

- Confirm on Testnet that a weight-1 signer with the low threshold at 1 can submit SetTrustLineFlags for the tBENJI issuer and is refused for a payment from it, before relying on it.
- Choose whether the IP limit uses the address Caddy forwards; check the header Caddy sets on the OVH host.

## Amended at build

- **Its own database role, not the API's.** The API's role stays read-only (`default_transaction_read_only`). The faucet connects as `usance_faucet`, which owns only the `faucet` schema and its `grants` table (`deploy/ovh/initdb/11-faucet.sh`); reservations take a table lock so simultaneous requests from one address cannot both pass.
- **The distributor sets itself up.** The API funds the distributor with Friendbot and opens its three trustlines on first start; `scripts/testnet/faucet.sh <distributor>` then approves its tBENJI holding, tops the float up to 1,000,000 of each and adds it to the tBENJI issuer as a weight-1 signer (master weight 2, thresholds 1, 2, 2). Which holdings need approval is read from each issuer's own flags, not written into the code.
- **Real client addresses.** The API now trusts the proxy's forwarded address (`USANCE_API_TRUST_PROXY`); its port is bound to the host's loopback, so only the host's Caddy reaches it. The general per-minute limit therefore applies per visitor too, where before every visitor shared Caddy's address.
- **Open items closed on Testnet (26 Dec 2026).** The distributor's payment from the tBENJI issuer was refused with `op_bad_auth`, while its approval in each grant succeeds. A new account went through Friendbot, one trustline transaction and the faucet, and received 1,000 of each; a second address from the same network was refused the same day. The grant table records the visitor's public address, not a container address.
