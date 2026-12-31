# ADR: The agent lender account is OpenZeppelin's smart account, deployed as published

- Status: Accepted
- Date: 2026-12-31
- Decided by: Signor1, 2026-12-31
- Supersedes: decision 2 of [ADR-2026-12-31-agents](ADR-2026-12-31-agents.md), where it names a `contracts/agent-account` crate

## In plain words

The agent ADR said Usance would add its own contract, `contracts/agent-account`, for the agent lender account. Instead, the account is OpenZeppelin's own smart account contract, deployed exactly as OpenZeppelin publishes it, from the version Usance already uses for its admin accounts. The limits on the agent come from OpenZeppelin's spending-limit and recipient-guard policy contracts, also deployed as published. Usance writes no contract code for this, so what guards a lender's money is code OpenZeppelin wrote and maintains, and there is less to audit.

## Context

- [ADR-2026-12-31-agents](ADR-2026-12-31-agents.md) decision 2 planned `contracts/agent-account`, "OpenZeppelin's smart account built from `stellar-accounts` 0.8.0 with no custom logic".
- Usance's governance accounts already use OpenZeppelin's `multisig-account-example`, built by `scripts/testnet/deploy.sh` from the pinned commit `c7e9cc8`, with no Usance crate around it.
- That commit is `stellar-accounts` 0.8.0 and ships the spending-limit and recipient-guard policies as example contracts, which closed the agent ADR's open item on a recipient limit.

## References read

| Source (file and function, or document section)                                            | What we adopt                                                                                                                           | What we change and why                                   |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| OpenZeppelin `stellar-contracts` at `c7e9cc8`, `examples/multisig-smart-account/account`   | The account contract, its constructor (`Default` rule) and `add_context_rule`, `remove_context_rule`, `get_context_rule`, `auth_digest` | Nothing; deployed as published                           |
| Same, `examples/multisig-smart-account/spending-limit-policy` and `recipient-guard-policy` | Both policies, one deployment each shared by every agent account                                                                        | Nothing                                                  |
| `scripts/testnet/deploy.sh`                                                                | Building OpenZeppelin examples from the pinned commit and deploying them as-is                                                          | The same pattern, in `scripts/testnet/agent-policies.sh` |

## Options

1. **A `contracts/agent-account` crate** that wraps OpenZeppelin's library with no custom logic. Usance owns and builds the contract; any slip in the wrapper is ours to audit.
2. **OpenZeppelin's example contracts, deployed as published,** as Usance's governance accounts are.

## Decision

Option 2. The account code (`d22b66a3…` on Testnet), the spending-limit policy and the recipient-guard policy are built by `scripts/testnet/agent-policies.sh` from commit `c7e9cc8` and deployed unchanged. `usance-agent-account` creates accounts from that code.

## Consequences

- No Usance contract code to write, test or audit for the account; an upgrade follows OpenZeppelin's releases through the pinned commit.
- The account is upgradeable by its owner rule only (OpenZeppelin's example), never by the agent's rules, which name other contracts.
- Proven on Testnet with the agent run recorded in the agent tools pull request.

## Open items

None.
