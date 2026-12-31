import { TESTNET } from "@/config/testnet";

export type LiveState = "live" | "built" | "planned";

export interface LedgerRow {
  name: string;
  state: LiveState;
  detail: string;
  address?: string;
}

export interface LedgerGroup {
  id: string;
  title: string;
  lead: string;
  rows: LedgerRow[];
}

const { contracts } = TESTNET;

export const LEDGER: LedgerGroup[] = [
  {
    id: "contracts",
    title: "Contracts",
    lead: "All live on Stellar Testnet. The timelock owns the auction, locker, oracle guard and lend vault. Each address opens in a block explorer.",
    rows: [
      {
        name: "Auction",
        state: "live",
        detail: "Takes sealed orders, opens them, clears one rate and settles.",
        address: contracts.auction,
      },
      {
        name: "Locker",
        state: "live",
        detail: "Holds collateral, runs repayment and sales, and mints each auction's claim token.",
        address: contracts.locker,
      },
      {
        name: "Oracle guard",
        state: "live",
        detail: "Prices every token through a ceiling or a band.",
        address: contracts.oracleGuard,
      },
      {
        name: "Rate feed",
        state: "live",
        detail: "Records each cleared auction and publishes the term rate. It has no owner.",
        address: contracts.rateFeed,
      },
      {
        name: "Timelock",
        state: "live",
        detail:
          "Owns the auction, locker, oracle guard and lend vault; each change waits 120 ledgers.",
        address: contracts.timelock,
      },
      {
        name: "Lend vault",
        state: "live",
        detail: "Keeps lenders' waiting cash in Blend's Testnet pool between auctions.",
        address: contracts.lendVault,
      },
      {
        name: "Test value feed",
        state: "live",
        detail:
          "Prices the stand-ins, set by the deployer's key. It refuses to run on any network but Testnet.",
        address: contracts.testValueFeed,
      },
    ],
  },
  {
    id: "services",
    title: "Services",
    lead: "Off-chain helpers. None is required: any account can call every public step.",
    rows: [
      {
        name: "Keeper",
        state: "live",
        detail:
          "Clears, settles, refunds, records rates, liquidates, reveals sealed rates and keeps contract storage alive. Runs all the time on our server from its own account, which holds no special role.",
      },
      {
        name: "Indexer and history API",
        state: "live",
        detail:
          "Keeps every event and serves auction, rate and account history at 148.113.179.65/v1. The auction, rate, liquidation and account pages read it.",
      },
      {
        name: "Collateral faucet",
        state: "live",
        detail:
          "POST /v1/faucet on the same API sends 1,000 each of tUSDY, tBENJI and tUSDM1 to a new tester, once every 24 hours per address and per IP address.",
      },
      {
        name: "Agent tools",
        state: "live",
        detail:
          "A Model Context Protocol server an AI agent runs on its own machine. It reads markets, rates and accounts, previews a lend order and prepares sealed lend orders the keeper reveals. It cannot borrow.",
      },
      {
        name: "Agent lender accounts",
        state: "live",
        detail:
          "OpenZeppelin's smart account, deployed unchanged. Its owner lets an agent's key lend through Usance only, up to a USDC limit per period, paid only to the auction and the Lend vault, until a set date.",
      },
      {
        name: "Agent spending limit policy",
        state: "live",
        detail: "OpenZeppelin's policy that caps the USDC an agent can move per period.",
        address: "CAFWDREHTSURLZYMMBTDNWWOQPDKZ24Y7ZA3A2M4SMRSLF25EISGJH3U",
      },
      {
        name: "Agent recipient guard policy",
        state: "live",
        detail:
          "OpenZeppelin's policy that lets an agent's USDC go only to the auction and the Lend vault.",
        address: "CBUMABMC4GUT66CJUSEVNLCFSSP23ZFQVEOBBZ72JXG5HUGTN5AISAAT",
      },
    ],
  },
  {
    id: "site",
    title: "This site",
    lead: "What the pages here read from the chain today.",
    rows: [
      {
        name: "Market figures",
        state: "live",
        detail:
          "Rates, terms, margins and the next auction are read from Testnet as you load the page.",
      },
      {
        name: "Live readings on this page",
        state: "live",
        detail:
          "Pauses, the sale breaker, the change delay and every collateral's price, read on each visit.",
      },
      {
        name: "Testnet guide",
        state: "live",
        detail:
          "Test XLM from Stellar's Friendbot, test USDC from Blend, and 1,000 each of tUSDY, tBENJI and tUSDM1 from Usance's faucet once every 24 hours.",
      },
      {
        name: "Wallet connection",
        state: "live",
        detail:
          "Connects xBull, LOBSTR, Albedo, Hana, Varial, Ledger and MetaMask through the Stellar Wallets Kit. Your wallet signs each transaction.",
      },
      {
        name: "Lending, borrowing and repaying on the Desk",
        state: "live",
        detail:
          "Sealed lending and borrowing orders with a live preview, reveals, collateral changes, repayment, redemption, the lend vault and collateral sales, all signed from your wallet.",
      },
      {
        name: "Browser notifications",
        state: "live",
        detail:
          "Switched on from the Desk, they tell you when your rate is revealed, an auction clears, a repayment deadline nears, claims can be redeemed or a sale starts on your collateral, while a Desk tab is open.",
      },
      {
        name: "Bring USDC from another chain",
        state: "built",
        detail:
          "Moves USDC from thirteen chains to your Stellar address with Circle's CCTP, proven from Arc and Base. Its burn step stays closed on Testnet until the markets lend Circle's USDC instead of Blend's test USDC.",
      },
      {
        name: "Auction, rate and liquidation pages",
        state: "live",
        detail:
          "Every auction with its orders, every rate, open and ended sales, and each account, from the history API; open auctions and sales refresh in the browser.",
      },
    ],
  },
  {
    id: "live-network",
    title: "Before the live network",
    lead: "Nothing here runs with real money until each of these is done.",
    rows: [
      {
        name: "Independent audit",
        state: "planned",
        detail: "Internal reviews and tests are done. An external audit is not.",
      },
      {
        name: "Legal review",
        state: "planned",
        detail: "The terms, privacy notice and risk statement are drafts.",
      },
      {
        name: "Issuer terms and value feeds",
        state: "planned",
        detail: "Each real token needs its issuer's terms to allow lending and a real value feed.",
      },
    ],
  },
];

export function tally(groups: readonly LedgerGroup[]): Record<LiveState, number> {
  const counts: Record<LiveState, number> = { live: 0, built: 0, planned: 0 };
  for (const row of groups.flatMap((group) => group.rows)) counts[row.state] += 1;
  return counts;
}
