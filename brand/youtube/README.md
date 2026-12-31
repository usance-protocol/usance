# YouTube upload kit

The films live on YouTube, not in this repository. The video files stay on the machine that rendered them (`brand/motion/usance-explained-1080p.mp4` and `brand/motion/usance-technical-1080p.mp4`, ignored by git) and can be rendered again from `brand/motion/source/`.

For each upload: the video file, the thumbnail and the captions file below, then the title, description and settings as written here. Chapters work from the description: YouTube needs the first at 0:00, at least three, and each at least ten seconds long.

These are the fourth cut of both films, published on 31 Dec 2026, adding AI agents and USDC from other chains through Circle's CCTP. They replace the third cut (https://youtu.be/lwnTRb4XL7Q and https://youtu.be/NlsW-DfJMis); the second cut (https://youtu.be/YZh8cNmQJ3A and https://youtu.be/0-WVjHsLt0w) and the first (https://youtu.be/qqXx-rpBMJA and https://youtu.be/YUA5L8NwBkI) were replaced before that.

## 1. How Usance works

Published: https://youtu.be/zIJgMmz6_nE

- File: `brand/motion/usance-explained-1080p.mp4` (3:35, 1920 by 1080, 60 fps)
- Thumbnail: `usance-explained-thumbnail.png` (1280 by 720)
- Captions: `usance-explained.en.srt`, English
- Category: Education. Audience: not made for kids.

Title:

```
How Usance works: one fixed rate, one fixed term
```

Description:

```
Mr A wants to borrow dollars for 91 days. Mr B wants a steady return for the same 91 days. Usance matches them at one fixed rate, set by a sealed-bid auction on Stellar.

In three and a half minutes: why floating rates leave both of them guessing, how sealed bids work and open themselves when bidding closes, how one clearing rate is found, what happens at settlement and at maturity, how waiting dollars keep earning in the lend vault, how an AI agent can lend within limits its owner sets, how USDC on other chains reaches Stellar through Circle's CCTP, and how lenders are protected.

Try it on Stellar Testnet: https://usance-p.vercel.app/desk
Get test funds: https://usance-p.vercel.app/desk/testnet

Usance is live on Stellar Testnet. It is not audited, and nothing on Testnet uses real funds. Figures in this film are examples.

Chapters
0:00 Meet Mr A and Mr B
0:23 Floating rates, and a fixed alternative
0:41 Sealed bids
1:02 Bidding closes, bids open themselves
1:16 One clearing rate, the same for both
1:33 Settlement and the 91-day term
1:53 Maturity
2:06 The lend vault
2:17 An AI agent that lends within limits
2:38 USDC from other chains, through CCTP
2:53 Built to protect the lenders
3:14 A public term rate, and the Desk

Technical overview: https://youtu.be/eR_4JE4F9Wk
```

## 2. Usance under the hood

Published: https://youtu.be/eR_4JE4F9Wk

- File: `brand/motion/usance-technical-1080p.mp4` (7:03, 1920 by 1080, 60 fps)
- Thumbnail: `usance-technical-thumbnail.png` (1280 by 720)
- Captions: `usance-technical.en.srt`, English
- Category: Science and Technology. Audience: not made for kids.

Title:

```
Usance technical overview: sealed-bid repo auctions on Stellar
```

Description:

```
How Usance works under the hood: a suite of Soroban smart contracts, the services around them, the standards each part follows, the Desk recorded live on Stellar Testnet, the tools and bounded accounts that let AI agents lend, and USDC from other chains through Circle's CCTP.

Usance is live on Stellar Testnet. It is not audited, and nothing on Testnet uses real funds. Figures in this film are examples.

Try it: https://usance-p.vercel.app/desk
Docs, contracts and tokens: https://usance-p.vercel.app/docs
API: https://148.113.179.65/openapi.json
Source: https://github.com/usance-protocol/usance

Chapters
0:00 The model: a repo
0:20 On chain: the contract suite
0:46 Off chain: read, archive, act
1:13 Auction lifecycle
1:27 Commit: a bound, sealed hash
1:53 Locks that leak nothing
2:05 Reveal: recompute and verify
2:18 Clearing: uniform price, maximum volume
2:41 Settlement: pull based, permissionless
2:58 Interest and rounding
3:17 Redemption
3:29 Oracle guard
3:51 Liquidation: a falling-price auction
4:10 The term rate
4:25 Governance: slow by design
4:40 Post-quantum ready
4:59 The Desk, live on Testnet
5:39 Agents: tools and a bounded account
6:24 USDC from other chains: CCTP
6:49 Where to start

Sources
Soroban smart contracts: developers.stellar.org
SEP-41 Token Interface: github.com/stellar/stellar-protocol
drand quicknet and timelock encryption: drand.love
US Treasury uniform-price auctions: 31 CFR Part 356
Term Finance auction contracts
Gnosis EasyAuction
MakerDAO Liquidations 2.0 (clip.sol, abaci.sol)
Aave v3 price cap adapters
Federal Reserve Bank of New York, SOFR methodology
EIP-4626 and OpenZeppelin ERC4626.sol (rounding direction)
OpenZeppelin Stellar Contracts
NIST FIPS 204 (ML-DSA)
Stellar Wallets Kit
Model Context Protocol, revision 2026-07-28
OpenZeppelin stellar-accounts 0.8.0 (smart account, spending limit and recipient guard policies)
Circle CCTP on Stellar: developers.circle.com

The plain-language version: https://youtu.be/zIJgMmz6_nE
```

## 3. The Usance pitch

Published: https://youtu.be/TJd7nxrwE2A

- File: `brand/pitch/usance-pitch-1080p.mp4` (4:58, 1920 by 1080, 30 fps), ignored by git; built from `brand/pitch/source/film.html` and the founder's recording
- Thumbnail: `usance-pitch-thumbnail.png` (1280 by 720)
- Captions: `usance-pitch.en.srt`, English
- Category: Science & Technology. Audience: not made for kids.

Title:

```
Usance: fixed-rate lending for real-world assets on Stellar
```

Description:

```
In April 2026, Aave's USDC pool hit 100% utilization. For five days lenders couldn't withdraw and borrowers paid the 14% maximum rate. Nobody chose that rate.

Usance is a repo market on Stellar: one fixed rate, for a fixed term, set by a sealed-bid auction. Borrowers lock tokenized collateral and receive USDC. Lenders supply USDC and receive claim tokens that repay with interest after maturity. Every auction publishes its clearing rate, so Stellar gets a public term rate anyone can build on.

In this pitch: the April 2026 records, why fixed income needs fixed rates on chain, why Stellar, how the auction works, what is built for institutions (oracle guard, timelock with a guardian, post-quantum control keys, falling-price collateral sales), and a demo of the Desk on Stellar Testnet.

Try it on Stellar Testnet: https://usance-p.vercel.app/desk
Get test funds: https://usance-p.vercel.app/desk/testnet
Source code: https://github.com/usance-protocol/usance

Usance is live on Stellar Testnet. It is not audited, and nothing on Testnet uses real funds.

Sources shown in the film: CoinDesk (20 Apr and 21 Oct 2026), crypto.news (23 Apr 2026), monetsupply.eth on X (19 Apr 2026), Stellar Development Foundation, "Q3 2026: The rail, put to work" (16 Nov 2026).

Chapters
0:00 The biggest lending market ran out of dollars
0:17 What happened, in the records
1:10 Why real-world assets need fixed rates
1:49 Why Stellar
2:12 Usance, and how it works
3:10 Built for institutions
3:49 Demo on Stellar Testnet
4:24 Where Usance is today

How Usance works, in three and a half minutes: https://youtu.be/zIJgMmz6_nE
Technical overview: https://youtu.be/eR_4JE4F9Wk
```

Tags:

```
Usance, Stellar, Soroban, fixed-rate lending, repo market, real-world assets, tokenized treasuries, USDC, DeFi, sealed-bid auction, term rate
```

## After upload

The web app embeds both on How it works (`apps/web/src/features/how-it-works/Videos.tsx`, by video ID and length) and links them from the README. Each description links to the other film; paste the updated descriptions into YouTube once both IDs are known.
