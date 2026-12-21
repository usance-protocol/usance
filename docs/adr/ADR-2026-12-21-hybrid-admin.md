# ADR: The hybrid admin account

- Status: Accepted
- Date: 2026-12-21
- Decided by: Signor1, 21 Dec 2026

## In plain words

Usance's admin and guardian can change settings and pause the market, so their keys matter most. Each will be an OpenZeppelin smart account that needs two signatures for every action: an ordinary Ed25519 key and an ML-DSA key, which is built to resist quantum computers. OpenZeppelin does not yet ship the piece that checks ML-DSA signatures, so we add a small one that hands the check to the network and follows the format other Stellar ML-DSA wallets already share. Nothing in it is audited yet, and we say so.

## Context

The accepted record `ADR-2026-12-21-post-quantum-accounts.md` (decision 3) and PRD PQ-2 require admin and guardian to be a hybrid account from an existing account framework, with its audit status stated. Today every Usance contract takes `admin` and `guardian` as plain addresses in its constructor, uses OpenZeppelin access control (`#[only_admin]`, `#[only_role(caller, "guardian")]`), and has no upgrade function. Read on 21 Dec 2026:

- OpenZeppelin stellar-contracts, rev `c7e9cc8` (the rev Usance pins): smart accounts take `Signer::External(verifier, key_data)` with `key_data` at most 256 bytes (`MAX_EXTERNAL_KEY_SIZE`), up to 15 signers per context rule. The `Verifier` trait has `verify(hash, key_data, sig_data) -> bool`, `canonicalize_key` and `batch_canonicalize_key`. Verifiers shipped: Ed25519 and WebAuthn. No ML-DSA.
- An ML-DSA-65 public key is 1,952 bytes, so it cannot be `key_data` itself.
- OpenZeppelin `audits/README.md`: smart accounts audited in v0.5.0, v0.6.0, v0.7.0 and v0.8.0; governance timelock in v0.6.0 and v0.7.0. Between the v0.8.0 audit and `c7e9cc8` there are smart-account commits that no listed audit covers (#993 social recovery, #998, #1002, #1006, #1008, #1009, #1012, #1025). v0.9.0-rc.1 (4 Dec 2026) is the next audit candidate.
- OpenZeppelin issue #1014 (open): a proposal for an ML-DSA verifier. It names three community verifiers that share one wire format: `key_data = sha256(public_key)`, `sig_data` = XDR of `{ public_key, signature }`, context `nido-mldsa-v1`. Starseal (MIT) uses the host functions; Perch (Apache-2.0) and an open Nido PR verify in contract code with the `fips204` crate. None is audited. The author reports a Testnet run of OpenZeppelin's multisig example account with both an Ed25519 and an ML-DSA-65 signer in one rule: 5,950,528 instructions, 7,056 transaction bytes, 24,486 stroops.
- Starseal `contracts/mldsa-verifier/src/lib.rs`, read in full: checks the digest length, decodes `sig_data`, picks the level from the key length, checks the signature length, returns `false` when `sha256(public_key)` is not `key_data`, then calls the host's `ml_dsa_*_verify`, which traps on a bad signature.

## References read

| Source                                                                                     | What we adopt                                                                          | What we change and why                                                                               |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| OpenZeppelin `examples/multisig-smart-account/account` and `ed25519-verifier` at `c7e9cc8` | The account and the Ed25519 verifier, unchanged, as Wasm we build from the pinned rev. | Nothing.                                                                                             |
| OpenZeppelin `packages/accounts/src/verifiers/mod.rs`                                      | The `Verifier` trait our ML-DSA verifier implements.                                   | Nothing.                                                                                             |
| OpenZeppelin issue #1014 and Starseal `mldsa-verifier/src/lib.rs`                          | The shared wire format and context, and the order of checks.                           | ML-DSA-65 only, the one level we use; fewer paths to test. Implements OpenZeppelin's trait directly. |
| SDF docs, Quantum Readiness, choosing a setup                                              | Ed25519 and ML-DSA both required.                                                      | Nothing.                                                                                             |

## Options

1. **OpenZeppelin smart account, Ed25519 verifier, and our own ML-DSA-65 verifier in the shared format.** About 40 lines that call the host function. Unaudited, but every line is ours to test.
2. **The same account with Starseal's verifier deployed as is.** Same format and logic, three levels, MIT. Unaudited, one maintainer, no release; we would still have to test it ourselves.
3. **Our own hybrid account contract.** Ruled out by the accepted record: no account contract of our own.
4. **Wait for OpenZeppelin's verifier.** Issue #1014 places it after v1.0.0; not before the hackathon deadline.

## Decision

Option 1.

1. **Accounts.** Two OpenZeppelin multisig example accounts built from `c7e9cc8`: one admin, one guardian, so a guardian key cannot change settings. Each has one context rule, default for all contexts, with two signers and no policy, so both must sign.
2. **Verifiers.** OpenZeppelin's Ed25519 example verifier, and a new `contracts/mldsa_verifier`: `verify` checks a 32-byte digest, decodes `sig_data`, requires a 1,952-byte key and a 3,309-byte signature (typed errors otherwise), returns `false` when `sha256(public_key) != key_data`, then calls `ml_dsa_65_verify` with context `nido-mldsa-v1`. `canonicalize_key` returns the commitment.
3. **Tests, red then green, with real signatures (`ml-dsa = "=0.1.3"`, already a dev-dependency):** an admin action and a guardian pause succeed with both signatures; refused with only Ed25519, only ML-DSA, the ML-DSA key of the other account, a signature over another digest, a key whose hash does not match, wrong lengths, and a replayed entry. One test signs with the shared context and one with the empty context, and only the first passes.
4. **Testnet.** A deployment script deploys both verifiers, both accounts and the five Usance contracts with these accounts as admin and guardian, and prints every ID. One admin action and one pause go through on Testnet; their hashes are recorded here.
5. **Public text.** Only after step 4: "the admin and guardian need an Ed25519 and an ML-DSA signature". Every mention states that the verifier and the post-v0.8.0 account changes are unaudited.

## Consequences

- Each admin action costs about 6 million instructions and 7 KB, by the Testnet figures above; admin actions are rare.
- Losing either key of an account freezes that role. Recovery is the timelock record's work; until then, Testnet only.
- Keys made for Nido, Perch or Starseal work with our verifier, and ours with theirs.
- When OpenZeppelin ships an audited ML-DSA verifier, ours is replaced by it and deleted.

## On Testnet (21 Dec 2026)

Superseded the same day by the timelock deployment in `ADR-2026-12-21-timelock.md`, where the hybrid admin proposes through the timelock; the README lists the live contracts.

Redeployed after the fixes in `ADR-2026-12-21-contract-audit.md`; every Usance contract on Testnet matches the reviewed build by Wasm hash.

`scripts/testnet/deploy.sh` builds the OpenZeppelin account and Ed25519 verifier from `c7e9cc8`, deploys everything below and signs the admin and guardian calls with `scripts/sign`. Each role's two seeds are kept in a file on the deploying machine (`~/.config/usance/testnet`, mode 600). Varial (formerly Freighter) cannot hold an ML-DSA key and refuses to sign for a contract account, so no wallet is used.

| Contract                | ID                                                                 |
| ----------------------- | ------------------------------------------------------------------ |
| Ed25519 verifier        | `CASV4LSMP2EJCUG7SX5WSVBWFT5UYQ5BVKNZ4KTJDRTE7QG6NOOUGRLU`         |
| ML-DSA-65 verifier      | `CCN3RJS2TFU44UH6P74UWNA2SFCMOGUCIIYO57D63LLE2RLMKPQDSPC4`         |
| Admin account           | `CBPMWLJTZIN6PN6Y6JX4YPJURT3ZZG2ZMFVHFE2HZSG6PITMQ5MKUAXK`         |
| Guardian account        | `CBOQ3DLXBFYGCXTYDJOXL5BUIDZDWPBYL32WFMMERWZ5JJALG2BLWMDP`         |
| Oracle guard            | `CCVK4Y7DFY4DGSUD3JXDTBX7PV436TEHLV4224GQ6UNU3WWBVX4F23ZC`         |
| Auction                 | `CDHS2FCRZWTWKUH3BG2ECTDCS5GH6XFCYKDTR3YW6GCVOTSMJK5KEQBP`         |
| Locker                  | `CDA2RFSSKHW2AQL2ZEGGRW7ORN3SLFP2QDMRC3KUYN7VUCANTMHKKYKB`         |
| Rate feed               | `CDZCWRANMKJC62MYPF7X4JRKQ7SO6DEBSLHRYOEXRHBKPSVICOPLUDBX`         |
| Claim token (Wasm hash) | `89f4ecd1d39087bce1c53c7f8c37e64dcd96b3f0ccdbfdb73ae6eda36e654a1f` |

| Call                            | Transaction                                                        | Size        | Fee (stroops) | Of which rent |
| ------------------------------- | ------------------------------------------------------------------ | ----------- | ------------- | ------------- |
| Admin sets the auction's locker | `7172913621c25b6db71456eb6205c81d77d4afe96a95108ebb4e3fdff49a5586` | 6,888 bytes | 2,239,999     | 2,219,073     |
| Guardian pauses the auction     | `f4232fc8cd8914cbaeb3465c8b108853836703d983d85cfec13a252529f91859` | 6,924 bytes | 3,648,560     | 3,627,864     |
| Guardian unpauses it            | `c9943c1e461bd0ba3f66d5a34f2f4ca494f47e5777d267b2db29f735328420d1` | 6,924 bytes | 22,143        | 1,447         |

All three are `SUCCESS` on Testnet. Before them, the same admin call signed with the guardian's two keys was refused in simulation. Without rent, each call cost about 20,000 stroops.

## Open items

- Admin actions through a timelock, and key recovery: separate record.
