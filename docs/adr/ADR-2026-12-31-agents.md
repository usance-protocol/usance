# ADR: Usance for AI agents: agent tools and an agent lender with on-chain limits

- Status: Accepted
- Date: 2026-12-31
- Decided by: Signor1, 2026-12-31

## In plain words

An AI agent should be able to read Usance's markets and lend a treasury's waiting USDC at a fixed rate, without being able to take the money. This adds two things. First, **Usance tools for agents**: a small server an agent (Claude, or any tool that speaks the Model Context Protocol) runs on its own machine, which reads markets, rates, auctions and positions and prepares sealed orders. Second, an **agent lender**: a smart account owned by a person, in which the agent's key may only lend through Usance, only up to a spending limit the owner sets, and only until a date the owner sets. Those limits are enforced by the Stellar network, not by the agent's good behaviour. Sealed orders with automatic reveal suit agents well: the agent commits once, its rate stays hidden, and it never has to come back to reveal.

## Context

- Agents got wallets on Stellar in 2026: x402 and MPP payments, the Stellar CLI's agent commands with on-chain allowances, and OpenZeppelin smart accounts with context rules and policies, including an "agent wallet" walkthrough.
- Usance needs no contract change for this: `commit_offer` takes any `lender: Address` and calls `lender.require_auth()` (`contracts/auction/src/contract.rs`), so a smart account can be the lender; the USDC moves in the same call (`purchase.transfer(&order.owner, …)`); and the order can carry a sealed rate that the keeper reveals ([ADR-2026-12-24-timelock-reveal](ADR-2026-12-24-timelock-reveal.md)), keyed by owner and commitment ([ADR-2026-12-25-order-keys](ADR-2026-12-25-order-keys.md)).
- Everything an agent reads is already public in the API (`/v1/markets`, `/v1/rates/:termDays`, `/v1/calendars`, `/v1/auctions`, `/v1/accounts/:address`, `/v1/vault/lenders/:address`), and `@usance/sdk` already builds commitments (`commitment.ts`) and sealed rates (`seal.ts`).
- The maintainer asked on 31 Dec 2026 for this ADR after the research on agents and CCTP.

## References read

| Source (file and function, or document section)                                                                                                                                                                | What we adopt                                                                                                                                                                                                                                                                                                                                                                        | What we change and why                                                                                                               |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| OpenZeppelin Stellar contracts, Smart Account, Context Rules, Policies, Signers and Verifiers, Authorization Flow, Agent Wallet (docs.openzeppelin.com/stellar-contracts/accounts/*), `stellar-accounts` 0.8.0 | Context rules `Default` and `CallContract(address)`; one rule ID per auth context, each context must match its rule; an `External` Ed25519 signer for the agent on its own rules; `valid_until` on a rule; the spending limit policy, which counts `transfer` on the token its `CallContract` rule names over a rolling window of ledgers and rejects any other call under that rule | The agent's rules name only Usance's contracts and USDC, never `Default`                                                             |
| Same, Agent Wallet walkthrough: an owner rule on `Default` with no policy, and an agent rule on the token with the spending limit                                                                              | The owner and agent split                                                                                                                                                                                                                                                                                                                                                            | Adds rules for the auction, claims locker and lend vault, and a recipient limit on USDC, so the agent cannot send USDC anywhere else |
| Same, warning that an account can lock itself if no valid rule covers calls to the account                                                                                                                     | The owner rule is created with the account and the setup tool refuses to remove or expire it                                                                                                                                                                                                                                                                                         | None                                                                                                                                 |
| Stellar docs, Stellar CLI for Agents, Safety Architecture                                                                                                                                                      | Limits enforced by the network, and `--build-only` transactions a person signs                                                                                                                                                                                                                                                                                                       | Same two modes in the agent tools                                                                                                    |
| Model Context Protocol specification, tools                                                                                                                                                                    | Each Usance action is one typed tool with a JSON schema                                                                                                                                                                                                                                                                                                                              | None                                                                                                                                 |
| `packages/sdk` `commitment.ts`, `seal.ts`, generated contract bindings                                                                                                                                         | Commitments, sealed rates and transaction building, unchanged                                                                                                                                                                                                                                                                                                                        | None                                                                                                                                 |

## Options

1. **Documentation only.** An agent calls the API and builds transactions itself. Cheapest, but every agent re-implements commitments and sealing, and nothing limits a key.
2. **Agent tools only.** Reads and prepared transactions; a person signs everything. Safe and useful, but the agent cannot act alone.
3. **Agent tools, plus an agent lender smart account whose limits are on chain.** The agent can lend alone, within limits it cannot change.

## Decision

Option 3, in two parts that ship separately.

1. **Agent tools: `packages/agent-tools` (`@usance/agent-tools`),** a Model Context Protocol server over standard input and output, started with one command. Read tools: markets, term rates, calendar and open auctions, one auction, an account's orders, loans, claims and vault position, and an interest preview. Action tools: prepare a sealed lend order, cancel an order, redeem claims, queue USDC in the Lend vault. By default an action returns the unsigned transaction and a plain summary for a person to sign. Lending tools only; the tools do not prepare borrow orders.
2. **Agent lender: `contracts/agent-account`,** OpenZeppelin's smart account built from `stellar-accounts` 0.8.0 with no custom logic, so its Wasm hash can be checked against the source. A setup command creates it with:
   - **owner** rule: `Default`, the person's key or passkey, no policy;
   - **agent** rules, the agent's Ed25519 key only, each with `valid_until` set by the owner: `CallContract(auction)`, `CallContract(claims locker)`, `CallContract(lend vault)`, and `CallContract(USDC)` with the spending limit policy (amount and window set by the owner) and a recipient limit allowing only the auction and the lend vault.
     With the account's key configured, the agent tools sign as the agent through the account instead of returning an unsigned transaction. The owner can withdraw, change limits or remove the agent at any time with the owner rule.
3. **Soft limits in the tools, hard limits on chain.** The tools also refuse orders outside the owner's settings (lowest rate, longest term, largest order). The chain enforces the rest even if the tools are changed.
4. **Docs and Desk:** a "Usance for agents" docs page with setup, the tool list and the limits; the Desk shows an agent lender's orders like any other account.

## Consequences

- No change to Usance's contracts, API, indexer or keeper. New: one package, one contract built from OpenZeppelin's audited-library code, one setup command. Dependencies `@modelcontextprotocol/sdk` and `stellar-accounts`, pinned exactly.
- The agent cannot borrow: `commit_bid` moves collateral, and no agent rule names a collateral token, so the account rejects it.
- Tests: each tool against recorded API responses, including empty and error replies; contract tests on the real auction and USDC that the agent can commit, cancel and redeem, and is rejected when it sends USDC to itself, exceeds the limit, calls `commit_bid`, calls after `valid_until`, or changes its own rules. A full Testnet run: create the account, the agent lends through the tools, the keeper reveals, the auction clears, the agent redeems. Hashes go in the README.
- Smart-account client tooling is not publicly audited; the docs say Testnet and small amounts.

## Open items

- That a recipient-limit policy ships in `stellar-accounts` 0.8.0; if not, a minimal policy contract is proposed in a follow-up ADR before part 2 is built.
- That no auction, claims locker or lend vault function can send an account's funds to anyone but the account, checked function by function before the agent rules name them.
- Whether `smart-account-kit` supports 0.8.0 accounts (its support was in review); otherwise the tools build the account's authorization entries themselves, tested against the contract.
- The current `@modelcontextprotocol/sdk` version and API, read in its docs when building.
- Whether the sealed rate can be built outside a browser with the same `tlock-js` setup the Desk uses.
