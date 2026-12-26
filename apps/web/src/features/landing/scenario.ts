import { MARKET_TERMS } from "@/features/market";
import { borrowerFee } from "./quote";
import { borrowerDebt, lenderFace } from "./repay";

export const RATE_BP = 482;
export const TERM_DAYS = 91;

export interface Party {
  key: string;
  role: "lend" | "borrow";
  side: "left" | "right";
  seed: string;
  code: string;
  amount: bigint;
  bp: number;
  reveals: boolean;
}

const LISTED: Omit<Party, "side">[] = [
  {
    key: "l1",
    role: "lend",
    seed: "Amara",
    code: "USDC",
    amount: BigInt(250000),
    bp: 455,
    reveals: true,
  },
  {
    key: "l2",
    role: "lend",
    seed: "Diego",
    code: "USDC",
    amount: BigInt(1200000),
    bp: 462,
    reveals: true,
  },
  {
    key: "l3",
    role: "lend",
    seed: "Mei",
    code: "USDC",
    amount: BigInt(480000),
    bp: 470,
    reveals: true,
  },
  {
    key: "l4",
    role: "lend",
    seed: "Tunde",
    code: "USDC",
    amount: BigInt(2000000),
    bp: 476,
    reveals: true,
  },
  {
    key: "l5",
    role: "lend",
    seed: "Sofia",
    code: "USDC",
    amount: BigInt(750000),
    bp: 481,
    reveals: true,
  },
  {
    key: "b1",
    role: "borrow",
    seed: "Kwame",
    code: "CETES",
    amount: BigInt(900000),
    bp: 498,
    reveals: true,
  },
  {
    key: "b2",
    role: "borrow",
    seed: "Lucia",
    code: "tUSDY",
    amount: BigInt(1500000),
    bp: 492,
    reveals: true,
  },
  {
    key: "b3",
    role: "borrow",
    seed: "Arjun",
    code: "tBENJI",
    amount: BigInt(300000),
    bp: 488,
    reveals: false,
  },
  {
    key: "b4",
    role: "borrow",
    seed: "Elena",
    code: "tUSDM1",
    amount: BigInt(650000),
    bp: 485,
    reveals: true,
  },
  {
    key: "b5",
    role: "borrow",
    seed: "Femi",
    code: "CETES",
    amount: BigInt(1100000),
    bp: 483,
    reveals: true,
  },
];

export const LENDERS_SIDE: Party["side"] = "right";

export const PARTIES: Party[] = LISTED.map((party) => ({
  ...party,
  side: party.role === "lend" ? LENDERS_SIDE : LENDERS_SIDE === "right" ? "left" : "right",
}));

function fills(): Map<string, bigint> {
  const borrowers = PARTIES.filter((p) => p.role === "borrow" && p.reveals && p.bp >= RATE_BP);
  let demand = borrowers.reduce((sum, p) => sum + p.amount, BigInt(0));
  const result = new Map<string, bigint>();
  borrowers.forEach((p) => result.set(p.key, p.amount));
  PARTIES.filter((p) => p.role === "lend" && p.bp <= RATE_BP)
    .sort((a, b) => a.bp - b.bp)
    .forEach((p) => {
      const take = demand < p.amount ? demand : p.amount;
      result.set(p.key, take);
      demand -= take;
    });
  return result;
}

export const FILLS = fills();

export function outcome(party: Party) {
  const filled = FILLS.get(party.key) ?? BigInt(0);
  return {
    filled,
    back: party.amount - filled,
    owed:
      party.role === "borrow"
        ? borrowerDebt(filled, RATE_BP, TERM_DAYS)
        : lenderFace(filled, RATE_BP, TERM_DAYS),
    received: filled - borrowerFee(filled, MARKET_TERMS.servicingFeeBps, TERM_DAYS),
  };
}

export const ARRIVALS = ["b2", "l2", "l4", "b1", "l1", "b5", "l3", "b3", "b4", "l5"];
export const REVEALS = ["l1", "b1", "l2", "b2", "l3", "b4", "l4", "b5", "l5"];
