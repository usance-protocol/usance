import { StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";

const contract = z
  .string()
  .refine((value) => StrKey.isValidContract(value), "not a contract address");

const schema = z.object({
  USANCE_NETWORK_PASSPHRASE: z.string().min(1),
  USANCE_RPC_URL: z.url({ protocol: /^https?$/ }),
  USANCE_AUCTION: contract,
  USANCE_LOCKER: contract,
  USANCE_RATE_FEED: contract,
  USANCE_ORACLE_GUARD: contract,
  USANCE_TIMELOCK: contract,
  USANCE_LEND_VAULT: contract,
  USANCE_API_URL: z.url({ protocol: /^https?$/ }),
  USANCE_DRAND_RELAYS: z
    .string()
    .default(
      "https://api.drand.sh,https://api2.drand.sh,https://api3.drand.sh,https://drand.cloudflare.com"
    )
    .transform((value) => value.split(",").map((relay) => relay.trim()))
    .pipe(z.array(z.url({ protocol: /^https$/ })).min(2)),
  USANCE_DRAND_AGREEMENT: z.coerce.number().int().min(2).default(2),
  USANCE_KEEPER_SECRET_FILE: z.string().min(1),
  USANCE_KEEPER_FEE_FLOOR: z.coerce.number().int().min(100).default(100),
  USANCE_KEEPER_FEE_CEILING: z.coerce.number().int().positive().default(50_000_000),
  USANCE_KEEPER_MIN_BALANCE: z.coerce.bigint().positive().default(1_000_000_000n),
  USANCE_KEEPER_CYCLE_MS: z.coerce.number().int().min(5_000).default(30_000),
  USANCE_KEEPER_MAX_DUE_LEDGERS: z.coerce.number().int().positive().default(12),
  USANCE_KEEPER_RENT_EVERY_LEDGERS: z.coerce.number().int().positive().default(720),
  USANCE_KEEPER_RENT_CEILING: z.coerce
    .number()
    .int()
    .positive()
    .max(4_294_967_295)
    .default(1_000_000_000),
  USANCE_POLL_MS: z.coerce.number().int().min(500).default(5_000),
  USANCE_HEALTH_PORT: z.coerce.number().int().min(1).max(65_535).default(8_082),
});

export type Config = ReturnType<typeof config>;

export function config(env: NodeJS.ProcessEnv) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`
    );
    throw new Error(`invalid configuration\n${problems.join("\n")}`);
  }
  const values = parsed.data;
  if (values.USANCE_DRAND_AGREEMENT > values.USANCE_DRAND_RELAYS.length) {
    throw new Error("invalid configuration\nmore drand relays must agree than are listed");
  }
  if (values.USANCE_KEEPER_FEE_CEILING < values.USANCE_KEEPER_FEE_FLOOR) {
    throw new Error("invalid configuration\nthe fee ceiling is below the fee floor");
  }
  return {
    connection: { passphrase: values.USANCE_NETWORK_PASSPHRASE, rpcUrl: values.USANCE_RPC_URL },
    contracts: {
      auction: values.USANCE_AUCTION,
      locker: values.USANCE_LOCKER,
      rateFeed: values.USANCE_RATE_FEED,
      oracleGuard: values.USANCE_ORACLE_GUARD,
      timelock: values.USANCE_TIMELOCK,
      lendVault: values.USANCE_LEND_VAULT,
    },
    apiUrl: values.USANCE_API_URL,
    drand: { relays: values.USANCE_DRAND_RELAYS, agreement: values.USANCE_DRAND_AGREEMENT },
    secretFile: values.USANCE_KEEPER_SECRET_FILE,
    fees: { floor: values.USANCE_KEEPER_FEE_FLOOR, ceiling: values.USANCE_KEEPER_FEE_CEILING },
    limits: {
      cycleMs: values.USANCE_KEEPER_CYCLE_MS,
      maxDueLedgers: values.USANCE_KEEPER_MAX_DUE_LEDGERS,
      minBalance: values.USANCE_KEEPER_MIN_BALANCE,
    },
    rent: {
      everyLedgers: values.USANCE_KEEPER_RENT_EVERY_LEDGERS,
      ceiling: values.USANCE_KEEPER_RENT_CEILING,
    },
    pollMs: values.USANCE_POLL_MS,
    healthPort: values.USANCE_HEALTH_PORT,
  };
}
