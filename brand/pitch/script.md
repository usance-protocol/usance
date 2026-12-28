# Usance pitch: script and storyboard

About 4 minutes 30 seconds. You speak; the screen carries the evidence. Facts and sources are in [research.md](research.md).

**Layouts**

- **CORNER:** you sit in a square-cornered frame in the lower right (500 by 281 px, about 26% of the width, 48 px from the edges) for the whole film, while the screen carries the evidence.

**Recording**

- Landscape 1920 by 1080 (or 4K), 30 or 60 fps, eye level, plain background, even light from the front, a clip-on or USB microphone.
- Leave space around your head and shoulders: the corner frame crops to your face and shoulders.
- Record each section as its own take if you like. Pause two seconds before each section, and clap once on camera at the very start, so I can sync to the screen video.
- Speak to the lens. Read the line, then look up and say it; it does not need to be word perfect, and I will retime the screens to what you actually say.

---

## 1. Hook (0:00 to 0:20) · CORNER

**You say:**

> In April this year, the biggest lending market in crypto ran out of dollars. For five days, lenders couldn't take their money out, and borrowers paid fourteen percent. Nobody chose that rate. It just happened to them.

**Screen:** you in the corner. The headline "The biggest lending market in crypto ran out of dollars." fills the frame, then three figures land in turn: 100% utilization, 5 days at the ceiling, 14% the maximum borrow rate. "Nobody chose that rate." closes it.

## 2. The problem, in the records (0:20 to 1:10) · CORNER

**You say:**

> Here's what that looked like. After the KelpDAO exploit on the eighteenth of April, more than six billion dollars left Aave within hours. The USDC, USDT and ETH pools all hit one hundred percent utilization.
>
> Spark's head of strategy put it plainly: users couldn't withdraw, so they borrowed against their own stuck deposits instead.
>
> On a floating-rate pool, the rate is a curve. Push utilization from ninety-two percent to a hundred, and the borrowing rate jumps from four to fourteen percent. Circle's chief economist then proposed raising that ceiling as high as fifty percent.

**Screen:**

1. The CoinDesk headline of 20 April 2026, "A $300M borrowing spike on Aave signals liquidity crunch after exploit", with the date highlighted.
2. Three utilization bars, ETH, USDT and USDC, filling to 100%, with "$6B+ left Aave within hours".
3. The real post from @MonetSupply, shown as it appears on X, with the line "users can't withdraw due to 100% utilization" highlighted.
4. Aave's rate curve, drawn live: flat to 92% utilization, then a steep climb from 4% to 14%. A dot rides it to the top.
5. The crypto.news headline of 23 April 2026 about Circle's proposal, with "as high as 50%" circled.

## 3. Why it matters for real-world assets (1:10 to 1:45) · CORNER

**You say:**

> This matters because the assets coming on chain are fixed-income assets. Treasury bills, government bonds, money-market funds. In the United States, fixed income is a fifty-one-trillion-dollar market; floating-rate loans are about one point six trillion. A treasurer can't borrow against a bond at a rate that changes every block.
>
> CoinDesk said it directly in October: fixed-rate lending is the clearest growth lever for real-world assets on chain.

**Screen:**

1. Two bars: US fixed income, about $51 trillion, and floating-rate leveraged loans, about $1.6 trillion (SIFMA and LSTA, via CoinDesk).
2. The CoinDesk pull quote of 21 October 2026, set large, with the byline.

## 4. Why Stellar (1:45 to 2:05) · CORNER

**You say:**

> And Stellar already holds the collateral. More than five billion dollars of tokenized assets, more than a tenth of the world's total, from issuers like Spiko, Franklin Templeton, Ondo and Etherfuse. But borrowing against them still means a rate that floats with every deposit and withdrawal.

**Screen:** a counter climbing to $4.1B at 30 September 2026, "more than 6× a year earlier", then on to "$5B+, early November 2026"; then the issuers' names in a row; then "12.7% of all tokenized RWAs" and "42% of tokenized non-US government debt". Each figure carries "Stellar Development Foundation, Q3 2026 report" in small type.

## 5. The turn (2:05 to 2:15) · CORNER

**You say:**

> So we built Usance. One fixed rate, for a fixed term, set by an auction, on Stellar.

**Screen:** you in the corner. The Usance mark, then "One fixed rate. One fixed term." in large type, then "Set by an auction · on Stellar".

## 6. How it works (2:15 to 3:05) · CORNER

**You say:**

> It's a repo market. A borrower locks tokenized collateral and receives USDC. A lender supplies USDC and receives claim tokens that pay back, with interest, after maturity.
>
> The rate comes from a sealed-bid auction. Everyone submits a hidden rate. When bidding closes, the rates open, often by themselves, through a public time beacon. The contract finds the single rate where lending and borrowing meet, and everyone matched gets that same rate.
>
> Then nothing floats until the loan ends. And every auction publishes its rate, so Stellar gets a public term rate anyone can build on.

**Screen:** clips from the explainer film: sealed bids into the box, the reveal with the time beacon, the two curves crossing at one rate, settlement, the term road. Then the term-rate line drawing across 7, 28 and 91 days.

## 7. Built for institutions (3:05 to 3:35) · CORNER

**You say:**

> It's built the way institutions need it built. Prices pass through an oracle guard that needs a quorum and drops stale sources. Every change waits in a public timelock, with a guardian who can stop it. Our own control keys need both a classical and a post-quantum signature. A loan that falls below its margin is closed by a falling-price sale that repays the lenders. And an indexer, an API and a keeper run all of it, around the clock.

**Screen:** the contract suite diagram from the technical film, each part lighting up as you name it: oracle guard, timelock and guardian, Ed25519 plus ML-DSA, liquidation, indexer, API, keeper.

## 8. Demo (3:35 to 4:10) · CORNER

**You say:**

> Here it is, live on Stellar Testnet. Connect a wallet such as LOBSTR or xBull. Get test funds and collateral from the faucet. Pick an auction, enter an amount and a rate, and the preview shows exactly what you'll lock and what comes back, using the contract's own maths. Every transaction is tracked step by step, and the whole market is visible: activity, auction history, term rates and liquidations.

**Screen:** a fresh recording of the Desk: connect, the Testnet guide faucet, Lend, an order with the live preview, the seven-step tracker, Market activity, an auction's record. Large and crisp; your corner frame shrinks to make room.

## 9. Where we are (4:10 to 4:25) · CORNER

**You say:**

> Usance is open source and live on Stellar Testnet today: thirteen markets, with lending, borrowing, reveals, repayment, the vault and collateral sales proven end to end on chain. It isn't audited yet, and that's what comes next.
>
> Usance. A fixed rate, for a fixed term.

**Screen:** you in the corner. The lockup, "Live on Stellar Testnet · 13 markets · open source", the six steps proven on chain, "Not audited yet", the links usance-p.vercel.app and github.com/usance-protocol/usance, then "A fixed rate, for a fixed term."

---

## Words to say carefully

- "Utilization" sounds like you-til-ih-ZAY-shun.
- Say "Stellar Testnet", never "mainnet". For the future, say "Stellar's live network".
- Keep every number as written: these are the sourced figures.
