import { StrKey } from "@stellar/stellar-sdk";
import { z } from "zod";

const contract = z
  .string()
  .refine((value) => StrKey.isValidContract(value), "not a contract address");

const schema = z.object({
  USANCE_NETWORK_PASSPHRASE: z.string().min(1),
  USANCE_RPC_URL: z.url({ protocol: /^https?$/ }),
  DATABASE_URL: z.string().min(1),
  USANCE_AUCTION: contract,
  USANCE_LOCKER: contract,
  USANCE_RATE_FEED: contract,
  USANCE_ORACLE_GUARD: contract,
  USANCE_TIMELOCK: contract,
  USANCE_LEND_VAULT: contract,
  USANCE_START_LEDGER: z.coerce.number().int().positive(),
  USANCE_POLL_MS: z.coerce.number().int().min(500).default(5_000),
  USANCE_HEALTH_PORT: z.coerce.number().int().min(1).max(65_535).default(8_081),
  USANCE_MAX_LAG_LEDGERS: z.coerce.number().int().positive().default(60),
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
  return {
    network: values.USANCE_NETWORK_PASSPHRASE,
    rpcUrl: values.USANCE_RPC_URL,
    databaseUrl: values.DATABASE_URL,
    contracts: {
      auction: values.USANCE_AUCTION,
      locker: values.USANCE_LOCKER,
      rateFeed: values.USANCE_RATE_FEED,
      oracleGuard: values.USANCE_ORACLE_GUARD,
      timelock: values.USANCE_TIMELOCK,
      lendVault: values.USANCE_LEND_VAULT,
    },
    startLedger: values.USANCE_START_LEDGER,
    pollMs: values.USANCE_POLL_MS,
    healthPort: values.USANCE_HEALTH_PORT,
    maxLagLedgers: values.USANCE_MAX_LAG_LEDGERS,
  };
}
