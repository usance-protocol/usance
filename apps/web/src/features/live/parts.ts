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
    lead: "All live on Stellar Testnet and owned by the timelock. Each address opens in a block explorer.",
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
        detail: "Records each cleared auction and publishes the term rate.",
        address: contracts.rateFeed,
      },
      {
        name: "Timelock",
        state: "live",
        detail: "Owns every privileged change; each one waits 120 ledgers.",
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
        detail: "Prices the stand-ins. It refuses to run on any network but Testnet.",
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
          "Keeps every event and serves auction, rate and account history, read-only, at 148.113.179.65/v1. The auction, rate, liquidation and account pages read it.",
      },
    ],
  },
  {
    id: "site",
    title: "This site",
    lead: "What the pages here read from the chain today, and what they only preview.",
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
        detail: "Funds a new Testnet account with test XLM from Stellar's Friendbot.",
      },
      {
        name: "Wallet connection",
        state: "planned",
        detail: "Shown as a preview on the Desk. Nothing signs yet.",
      },
      {
        name: "Bidding, lending and repaying on the Desk",
        state: "planned",
        detail:
          "The contracts accept these calls today; the Desk forms come with wallet connection.",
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
