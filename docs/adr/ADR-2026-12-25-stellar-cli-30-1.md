# ADR: Pin Stellar CLI 30.1.0, the version the Testnet contracts were built with

- Status: Accepted
- Date: 2026-12-25
- Decided by: Signor1, 2026-12-25

## In plain words

The Stellar CLI writes its own version into every contract it builds, so two versions of the CLI give the same code two different fingerprints. The README and CI say Usance uses version 30.0.1. The contracts running on Testnet were in fact built with 30.1.0. This change makes the README and CI say 30.1.0, so that what we document, what CI builds and what runs on Testnet agree. It also means the coming redeployment only has to upload the two contracts whose code changed, instead of all of them.

## Context

- **The pin.** `README.md` lists Stellar CLI 30.0.1 under the toolchain and says the 25 Dec 2026 deployment was "built with Stellar CLI 30.0.1". `.github/workflows/ci.yml` installs `stellar/stellar-cli@v30.0.1` in two jobs. CONTRIBUTING asks deployers to use the README's version, because the CLI's version goes into every Wasm it builds.
- **What is on chain.** Every deployed Usance contract carries the build metadata `cliver: 30.1.0#91ab0ef30cfe5c01264433970f496d54fac70b7a` (read with `stellar contract info meta` on Wasm fetched from Testnet, 25 Dec 2026). The deployment used Homebrew's `stellar-cli` 30.1.0, the only version installed on the deploying machine.
- **Measured.** Building the current `main` (`b8e7543`):
  - With 30.1.0, the locker, oracle guard, timelock, rate feed and Testnet value feed match their deployed hashes exactly. Only the auction and the lend vault differ, which are the two contracts ADR-2026-12-25-order-keys changed.
  - With 30.0.1, all seven differ.
- **Why it matters now.** ADR-2026-12-25-order-keys requires a Testnet redeployment. With 30.0.1, every contract would be uploaded again; CONTRIBUTING notes that during a Testnet rent spike each upload can cost thousands of XLM. With 30.1.0, the unchanged code is already on chain.

## References read

| Source                                                                                                         | What we adopt                                                                                                                                                                                                                                                                                                                                                                          | What we change and why                                                             |
| -------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Stellar CLI v30.1.0 release notes (github.com/stellar/stellar-cli/releases/tag/v30.1.0, published 15 Dec 2026) | Features: experimental `stellar checkout`, a setting for `.env` lookup in parent folders. Fixes: token commands can no longer sign as accounts other than the source; terminal control characters escaped in output; events decoded only with the emitting contract's spec; legacy `SOROBAN_*` variables no longer override `STELLAR_*`. The notes list no change to `contract build`. | Nothing. None of these changes affects how our scripts deploy or invoke contracts. |
| `stellar/stellar-cli` repository, `action.yml` at tag `v30.1.0`                                                | The GitHub Action CI already uses exists at the new tag.                                                                                                                                                                                                                                                                                                                               | Nothing.                                                                           |
| Build metadata of the deployed contracts (`stellar contract info meta`)                                        | The on-chain version is 30.1.0.                                                                                                                                                                                                                                                                                                                                                        | The README's claim of 30.0.1 is corrected.                                         |

## Options

1. **Keep 30.0.1 and redeploy everything with it.** The pin stays, but it was never true of the deployed contracts, and every contract is uploaded again.
2. **Pin 30.1.0.** README, CI and Testnet agree; the redeployment uploads only the auction and the lend vault. Chosen.

## Decision

1. `.github/workflows/ci.yml` installs `stellar/stellar-cli@v30.1.0` in both jobs.
2. The README's toolchain table lists Stellar CLI 30.1.0, and its Testnet section names the CLI version the deployment was really built with.
3. Deployments use the pinned 30.1.0. The 30.0.1 binary installed for this check is removed.

## Consequences

- **CI builds with the same CLI as Testnet.** The claim token CI builds for the tests carries the same version as the deployed one.
- **The order-keys redeployment uploads two contracts**, the auction and the lend vault; the others reuse the code already on Testnet.
- **The deployment record becomes true.** Before each future deployment, the deployer checks `stellar --version` against the README, and after it, `stellar contract info meta` on one deployed contract.
