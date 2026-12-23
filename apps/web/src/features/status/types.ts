export type ContractRole = "auction" | "locker" | "oracleGuard" | "rateFeed" | "timelock";

export interface ContractEntry {
  role: ContractRole;
  id: string;
}

export interface ProtocolStatus {
  source: "sample" | "live";
  networkPassphrase: string;
  contracts: ContractEntry[];
  latestLedger: number;
  indexedThrough: number | null;
  marketPaused: boolean;
}

export const CONTRACT_COPY: Record<ContractRole, { name: string; does: string }> = {
  auction: {
    name: "Auction",
    does: "Takes sealed orders, opens them, clears one rate and settles.",
  },
  locker: {
    name: "Locker",
    does: "Holds collateral, opens each loan series and mints its claim token.",
  },
  oracleGuard: {
    name: "Oracle guard",
    does: "Prices every asset from the median of independent sources.",
  },
  rateFeed: { name: "Rate feed", does: "Publishes the term rate for each tenor." },
  timelock: { name: "Timelock", does: "Owns every privileged change; each one waits in public." },
};

export const ROLE_ORDER: ContractRole[] = [
  "auction",
  "locker",
  "oracleGuard",
  "rateFeed",
  "timelock",
];
