import { Keypair, StrKey } from "@stellar/stellar-sdk";
import { parseRate, parseUnits, unitsText } from "@usance/sdk";

export const USDC_DECIMALS = 7;

export interface Policy {
  minRateTicks: number | null;
  maxTermDays: number | null;
  maxOrder: bigint | null;
}

export type ContractName = "auction" | "locker" | "lendVault";

export interface AgentSettings {
  keypair: Keypair;
  account: string;
  verifier: string;
}

export interface Settings {
  apiUrl: string;
  rpcUrl: string;
  pins: Partial<Record<ContractName, string>>;
  policy: Policy;
  agent: AgentSettings | null;
}

const DEFAULT_VERIFIER = "CB6DU3IVIJZAT7XX6MHVEBFN3NKJV7MPVQ6VWF6CPYJUUX7LKFOH3XRB";

function readAgent(env: Env): AgentSettings | null {
  const secret = env.USANCE_AGENT_SECRET;
  const account = env.USANCE_AGENT_ACCOUNT;
  if (secret === undefined && account === undefined) return null;
  if (secret === undefined || account === undefined) {
    throw new Error("Set both USANCE_AGENT_SECRET and USANCE_AGENT_ACCOUNT, or neither.");
  }
  if (!StrKey.isValidEd25519SecretSeed(secret))
    throw new Error("USANCE_AGENT_SECRET is not a secret key");
  if (!StrKey.isValidContract(account))
    throw new Error("USANCE_AGENT_ACCOUNT is not a contract address");
  const verifier = env.USANCE_AGENT_VERIFIER ?? DEFAULT_VERIFIER;
  if (!StrKey.isValidContract(verifier))
    throw new Error("USANCE_AGENT_VERIFIER is not a contract address");
  return { keypair: Keypair.fromSecret(secret), account, verifier };
}

type Env = Record<string, string | undefined>;

const DEFAULT_API = "https://148.113.179.65";
const DEFAULT_RPC = "https://soroban-testnet.stellar.org";
const CONTRACTS: readonly ContractName[] = ["auction", "locker", "lendVault"];
const PINS: Record<ContractName, string> = {
  auction: "USANCE_AUCTION",
  locker: "USANCE_LOCKER",
  lendVault: "USANCE_LEND_VAULT",
};

function https(env: Env, name: string, fallback: string): string {
  const value = env[name] ?? fallback;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${name} is not a URL`);
  }
  if (url.protocol !== "https:") throw new Error(`${name} must use https`);
  return value.replace(/\/+$/, "");
}

function optional<T>(env: Env, name: string, read: (text: string) => T | null): T | null {
  const text = env[name];
  if (text === undefined || text.trim() === "") return null;
  const value = read(text);
  if (value === null) throw new Error(`${name} could not be read: ${text}`);
  return value;
}

export function readSettings(env: Env): Settings {
  const pins: Partial<Record<ContractName, string>> = {};
  for (const contract of CONTRACTS) {
    const name = PINS[contract];
    const value = env[name];
    if (value === undefined) continue;
    if (!StrKey.isValidContract(value)) throw new Error(`${name} is not a contract address`);
    pins[contract] = value;
  }
  return {
    apiUrl: https(env, "USANCE_API_URL", DEFAULT_API),
    rpcUrl: https(env, "USANCE_RPC_URL", DEFAULT_RPC),
    pins,
    policy: {
      minRateTicks: optional(env, "USANCE_MIN_RATE", parseRate),
      maxTermDays: optional(env, "USANCE_MAX_TERM_DAYS", (text) => {
        const days = Number(text);
        return Number.isInteger(days) && days > 0 ? days : null;
      }),
      maxOrder: optional(env, "USANCE_MAX_ORDER", (text) => parseUnits(text, USDC_DECIMALS)),
    },
    agent: readAgent(env),
  };
}

export function percent(ticks: number): string {
  return `${(ticks / 100).toFixed(2)}%`;
}

export function checkLend(
  policy: Policy,
  order: { rateTicks: number; termDays: number; amount: bigint }
): string | null {
  if (policy.minRateTicks !== null && order.rateTicks < policy.minRateTicks) {
    return `The owner's lowest rate is ${percent(policy.minRateTicks)}.`;
  }
  if (policy.maxTermDays !== null && order.termDays > policy.maxTermDays) {
    return `The owner allows loans of at most ${policy.maxTermDays} days.`;
  }
  return checkAmount(policy, order.amount);
}

export function checkAmount(policy: Policy, amount: bigint): string | null {
  if (policy.maxOrder !== null && amount > policy.maxOrder) {
    return `The owner allows orders of at most ${unitsText(policy.maxOrder, USDC_DECIMALS)} USDC.`;
  }
  return null;
}
