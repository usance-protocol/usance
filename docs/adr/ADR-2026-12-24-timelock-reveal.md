# ADR: Automatic reveal with timelock encryption

- Status: Accepted
- Date: 2026-12-24
- Decided by: Signor1, 2026-12-25

## In plain words

Today a bid stays secret because only the bidder knows its rate. The bidder must come back in the reveal window and send a second transaction, or lose the bond. With this change the app also locks the rate in a sealed envelope, which nobody can open until the reveal window starts, the bidder included. The envelope is stored with the order. Once the window opens, anyone can open it and reveal the bid, and our keeper does so automatically. Usance never sees a rate early, and a bidder who prefers can still reveal by hand.

## Context

- Gap 2 in `docs/research/2026-12-24-market-gaps-study.md`. PRD section 11 step 5 proposed handing the rate to our service at commit time, which would share every rate with us. It was never built.
- `contracts/auction/src/contract.rs` `reveal` already accepts the rate and salt from anyone, so a reveal by a third party needs no contract change.
- The lend vault (`ADR-2026-12-24-lend-vault.md`) commits offers while the lender is away, so it cannot depend on the lender coming back.

## References read

| Source (at commit)                                                                                         | What we adopt                                                                                               | What we change and why                                                                                                                                                                       |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Term `TermAuctionOfferLocker.sol` `revealOffers`, `_revealOffer` (`83584db`)                               | Reveal is permissionless; the contract only checks the hash.                                                | Term's hash binds price and nonce only, and (per a secondary source) its keepers held users' prices. Our hash binds network, contract, auction, owner and side, and no service holds a rate. |
| `drand/tlock` `README.md` "Security considerations" (`11afe7e`)                                            | Identity-based encryption to a future drand round; age with ChaCha20-Poly1305 for the payload.              | Nothing. Its limits become ours (Consequences).                                                                                                                                              |
| `drand/tlock-js` `timelockEncrypt`, `timelockDecrypt`, `roundForTime`, `src/drand/defaults.ts` (`17d817e`) | The browser and keeper library, with quicknet (3-second rounds, `bls-unchained-g1-rfc9380`) as the network. | Pinned to 0.9.0. Its last commit was in March 2024, so it is vendored behind a port, with known-answer tests against the Go implementation.                                                  |
| drand quicknet `/info`, fetched 24 Dec 2026                                                                | Chain hash `52db9ba7…`, genesis 1692803367, period 3 s; checked by the keeper at start-up.                  | Nothing.                                                                                                                                                                                     |

## Options

1. **Manual reveal only** (today). One missed window costs the bond. A vault cannot use it.
2. **Hand the rate to our keeper at commit** (PRD step 5, and Term in practice). Usance would see every rate early. Rejected.
3. **A threshold-encryption committee of our own.** No such network exists on Stellar, and running one is a new trust system. Rejected.
4. **drand timelock encryption to the round that starts the reveal window, with manual reveal kept.** Chosen.

## Decision

1. **App side:**
   - At commit, the SDK encrypts `(rate_tick, salt)` to the first quicknet round at or after the auction's `commit_end`.
   - Before sending, it parses its own ciphertext's header and checks the round and chain hash. It refuses a round earlier than `commit_end` and any network other than quicknet.
   - The salt and rate also stay in the local encrypted backup, as today.
2. **Auction side:**
   - `commit_offer` and `commit_bid` gain `sealed: Option<Bytes>`, capped at 1,024 bytes.
   - It is stored in temporary storage under `(auction_id, order_id)` until `reveal_end`, and published in the `Committed` event.
   - The contract never reads it. A wrong ciphertext only means the order needs a manual reveal.
3. **Keeper side:**
   - A `revealSealed` job runs at the start of each reveal window. It fetches the round from at least two drand relays and checks the beacon signature against the quicknet public key.
   - It decrypts each ciphertext and recomputes the commitment locally. Only matching pairs go to simulation, then to `reveal`.
   - Anyone may run it, and a bidder may reveal by hand at any time in the window.
4. **Copy:** the PRD's step 5 ("hand the reveal to our service") is removed. The app states that the sealed rate opens to everyone at the start of the reveal window, and to no one before.

## Consequences

- **Trust moves from "the bidder comes back" to "drand's threshold network does not collude early."**
  - If a threshold of drand nodes colluded, they could read rates before the window. That weakens privacy to the level of option 2. Funds are never at risk.
  - If drand stops, manual reveal still works.
- **Not quantum resistant** (tlock README). The rate is secret for at most about 24 hours, so this is recorded but not material.
- **Cost:** about 1 KB of temporary storage per order for one day, plus the event.
- **Tests:**
  - A known-answer ciphertext from the Go `tle` tool decrypts in our keeper.
  - An early round is refused by the SDK.
  - A garbage ciphertext never reaches `reveal`.
  - A ciphertext above 1,024 bytes is refused by the contract.
  - The keeper reveals nothing before the round, and reveals every valid order after it.
  - Two keepers race one reveal.
  - Then a full Testnet auction where nobody reveals by hand.

## Open items

- The exact ciphertext size for a 36-byte payload, to be measured. The 1,024-byte cap is set above it.
- Which drand relays to use (api.drand.sh, drand.cloudflare.com and others), and their availability terms.
