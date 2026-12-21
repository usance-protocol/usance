# ADR: Working with post-quantum accounts

- Status: Accepted
- Date: 2026-12-21
- Decided by: Signor1, 21 Dec 2026

## In plain words

Some Stellar wallets now protect accounts with ML-DSA, a signature scheme built to resist quantum computers. Usance does not build such a wallet. It makes sure any of them can lend and borrow here, proves it with a test that signs for real, and keeps its own admin keys behind both an ML-DSA and an ordinary key, as the Stellar Development Foundation now advises.

## Context

PRD section 13A planned for Usance to write its own ML-DSA account contract. A first record proposing that was withdrawn before review, after reading what the Stellar Development Foundation (SDF) publishes and what is deployed. Read on 21 Dec 2026:

- SDF's Quantum Readiness page puts "contracts that authorize users with `require_auth`, such as DeFi protocols" in the row "already compatible, in most cases: usually nothing", because `require_auth` hands the check to the account's own `__check_auth`. Accounts are listed as the work of wallets and account frameworks.
- SDF's ecosystem page lists two examples, two wallets (Nido on Testnet, Manatee in beta) and two account frameworks (Crossmint v3, not released; OpenZeppelin, with no ML-DSA verifier). No DeFi protocol. Each uses its own context string, so their signatures are not interchangeable.
- GitHub code search finds no ML-DSA use in the Blend, Soroswap, Aquarius, PaltaLabs or FxDAO organisations (public default branches only).
- SDF's Quantum Preparedness Update (4 Dec 2026): new research "does lower long-term confidence" in lattice signatures such as ML-DSA, so SDF is adding hybrid signing, where an account needs both an ML-DSA and an Ed25519 signature. Post-quantum signers for ordinary `G...` accounts are planned for Q1 2027.
- SDF's setup guide: requiring both signatures is "a good place to start"; ML-DSA alone gives up the device protection of passkeys unless keys are handled well. In the 17 Sep 2026 protocol meeting a core engineer called giving up hardware signing for a post-quantum property "a step backward".
- SDF's ML-DSA Account example (soroban-examples, `ml_dsa_account`) is one ML-DSA-65 key checked in `__check_auth` with an empty context, tested with the `ml-dsa` crate. It is labelled an API reference, not a full account.
- soroban-sdk 30 is "not yet audited" (SDF, 23 Nov 2026). This applies to every Usance contract.

## References read

| Source                                                            | What we adopt                                                                                   | What we change and why                                                                                          |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| SDF docs, Quantum Readiness: index, ecosystem, choosing a setup   | Protocols stay compatible through `require_auth`; hybrid signing for keys that matter.          | Nothing.                                                                                                        |
| SDF docs, ML-DSA Account example                                  | Its contract, as a test fixture only, and its way of signing with `ml-dsa`.                     | Its tests call `__check_auth` directly; ours sign real authorisation entries, including nested token transfers. |
| soroban-sdk 30.0.0 `env.rs` `set_auths`, `testutils/mock_auth.rs` | Building an authorisation entry with a nonce and expiry, then setting it with a real signature. | Nothing.                                                                                                        |

## Options

1. **Write our own ML-DSA account.** Withdrawn: it is a wallet's job, ML-DSA alone is no longer the advised setup, and it adds unaudited code we would maintain.
2. **Do nothing.** Compatibility would be claimed but not shown.
3. **Prove compatibility, and hold our own keys in a hybrid account.** Chosen.

## Decision

1. **No production contract is added.** Usance's contracts already check every permission with `require_auth` on an `Address` (PQ-1).
2. **An end-to-end test with real ML-DSA signatures.** A copy of SDF's example account is a test-only contract. A borrower and a lender that are such accounts go through bid, offer, reveal, settle, repay and redeem in the real auction and locker. Their permissions, including the token transfers they authorise, are signed authorisation entries, never mocked. Refused: a signature by another key, a changed signature, an entry for a different call, a replayed entry. The test records the instructions one ML-DSA authorisation costs. `ml-dsa = "=0.1.3"`, the crate and version the network verifies with, is a test-only dependency.
3. **Admin and guardian are held by a hybrid account**, needing an ML-DSA-65 and an Ed25519 signature together. Which existing account framework provides it is decided in the deployment record, with its audit status stated.
4. **Testnet proof (PQ-5)** uses an existing ML-DSA account and a signing library named in SDF's docs, in the deployment work.
5. **PRD 13A is rewritten to match** in this change.

## Consequences

- Public text may say "works with quantum-safe accounts". It may say the admin keys need a quantum-safe signature only once the hybrid admin is deployed. Never "the protocol is quantum-safe".
- No signature format or context string is ours to define, so we do not add to the fragmentation SDF describes.
- When post-quantum signers reach `G...` accounts, nothing in Usance changes.

## Found while building (21 Dec 2026)

- One ML-DSA-65 authorisation, covering an offer and its USDC transfer, measured 2,592,710 instructions in the test: 3,155,545 for the signed call against 562,835 for the same call with permission mocked. That is 0.65% of the 400,000,000 a transaction may use. The signature adds 3,309 bytes to the transaction.
- The test checks it is not passing by accident: with the account accepting any signature, the wrong-key case stops being refused; with a different context string, every real signature fails.
- An entry that signs the offer but leaves out its token transfer is refused, so a signer cannot be made to approve less than the call moves.

## Open items

- The hybrid admin account and its framework: deployment record.
- Admin role changes through a timelock: separate record.
