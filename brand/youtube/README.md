# YouTube upload kit

The two films live on YouTube, not in this repository. The video files stay on the machine that rendered them (`brand/motion/usance-explained-1080p.mp4` and `brand/motion/usance-technical-1080p.mp4`, ignored by git) and can be rendered again from `brand/motion/source/`.

For each upload: the video file, the thumbnail and the captions file below, then the title, description and settings as written here. Chapters work from the description: YouTube needs the first at 0:00, at least three, and each at least ten seconds long.

## 1. How Usance works

Published: https://youtu.be/qqXx-rpBMJA

- File: `brand/motion/usance-explained-1080p.mp4` (2:41, 1920 by 1080, 60 fps)
- Thumbnail: `usance-explained-thumbnail.png` (1280 by 720)
- Captions: `usance-explained.en.srt`, English
- Category: Education. Audience: not made for kids.

Title:

```
How Usance works: one fixed rate, one fixed term
```

Description:

```
Mr A wants to borrow dollars for 90 days. Mr B wants a steady return for the same 90 days. Usance matches them at one fixed rate, set by a sealed-bid auction on Stellar.

In under three minutes: why floating rates leave both of them guessing, how sealed bids work, how one clearing rate is found, what happens at settlement and at maturity, and how lenders are protected.

Usance is live on Stellar Testnet. It is not audited, and nothing on Testnet uses real funds. Figures in this film are examples.

Chapters
0:00 Meet Mr A, the borrower
0:16 And Mr B, the lender
0:24 Why floating rates are a problem
0:35 One fixed rate, one fixed term
0:43 Everyone bids their own limit
0:56 Sealed bids
1:05 Bidding closes
1:13 One clearing rate, the same for both
1:31 Settlement
1:43 The 90-day term
1:51 Maturity
2:02 Built to protect the lenders
2:24 A public term rate
2:32 Live on Testnet

Technical overview: https://youtu.be/YUA5L8NwBkI
```

## 2. Usance under the hood

Published: https://youtu.be/YUA5L8NwBkI

- File: `brand/motion/usance-technical-1080p.mp4` (4:59, 1920 by 1080, 60 fps)
- Thumbnail: `usance-technical-thumbnail.png` (1280 by 720)
- Captions: `usance-technical.en.srt`, English
- Category: Science and Technology. Audience: not made for kids.

Title:

```
Usance technical overview: sealed-bid repo auctions on Stellar
```

Description:

```
How Usance works under the hood: a suite of Soroban smart contracts, the services around them, and the standards each part follows.

Usance is live on Stellar Testnet. It is not audited, and nothing on Testnet uses real funds. Figures in this film are examples.

Chapters
0:00 Overview: the repo model
0:21 The contract suite
0:44 Indexer, API and keeper
1:07 Auction lifecycle
1:19 Commit: a bound, sealed hash
1:38 Locks that leak nothing
1:51 Reveal
2:05 Uniform-price clearing
2:28 Settlement and claim tokens
2:46 Interest and rounding
3:05 Redemption
3:18 Oracle guard
3:39 Falling-price liquidation
3:58 The term rate
4:13 Governance
4:27 Post-quantum accounts
4:47 Live on Testnet

Sources
Soroban smart contracts: developers.stellar.org
SEP-41 Token Interface: github.com/stellar/stellar-protocol
US Treasury uniform-price auctions: 31 CFR Part 356
Term Finance auction contracts
Gnosis EasyAuction
MakerDAO Liquidations 2.0 (clip.sol, abaci.sol)
Aave v3 price cap adapters
Federal Reserve Bank of New York, SOFR methodology
EIP-4626 and OpenZeppelin ERC4626.sol (rounding direction)
OpenZeppelin Stellar Contracts
NIST FIPS 204 (ML-DSA)

The plain-language version: https://youtu.be/qqXx-rpBMJA
```

## After upload

The web app embeds both as described in `docs/web-metadata.md`, section 7. Each description links to the other film; paste the updated descriptions into YouTube.
