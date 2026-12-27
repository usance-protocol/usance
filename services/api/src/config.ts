import { z } from "zod";

const origins = z
  .string()
  .default("")
  .transform((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin !== "")
  )
  .pipe(z.array(z.url({ protocol: /^https?$/ })));

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  USANCE_API_HOST: z.string().min(1).default("127.0.0.1"),
  USANCE_API_PORT: z.coerce.number().int().min(1).max(65_535).default(8_083),
  USANCE_API_ORIGINS: origins,
  USANCE_API_REQUESTS_PER_MINUTE: z.coerce.number().int().positive().default(120),
  USANCE_API_TRUST_PROXY: z.enum(["true", "false"]).default("false"),
  USANCE_FAUCET_SECRET_FILE: z.string().min(1).optional(),
  USANCE_FAUCET_DATABASE_URL: z.string().min(1).optional(),
  USANCE_FAUCET_ASSETS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((item) => item.trim())
        .filter((item) => item !== "")
        .map((item) => {
          const [code = "", issuer = ""] = item.split(":");
          return { code, issuer };
        })
    )
    .pipe(
      z.array(
        z.object({
          code: z.string().regex(/^[A-Za-z0-9]{1,12}$/),
          issuer: z.string().regex(/^G[A-Z2-7]{55}$/),
        })
      )
    ),
  USANCE_FAUCET_AMOUNT: z.coerce.bigint().positive().default(BigInt(1_000)),
  USANCE_FAUCET_WINDOW_HOURS: z.coerce.number().int().positive().default(24),
  USANCE_HORIZON_URL: z.url().default("https://horizon-testnet.stellar.org"),
  USANCE_FRIENDBOT_URL: z.url().optional(),
  USANCE_NETWORK_PASSPHRASE: z.string().default("Test SDF Network ; September 2015"),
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
  const faucet =
    values.USANCE_FAUCET_SECRET_FILE === undefined
      ? null
      : {
          secretFile: values.USANCE_FAUCET_SECRET_FILE,
          databaseUrl: required(values.USANCE_FAUCET_DATABASE_URL, "USANCE_FAUCET_DATABASE_URL"),
          assets: nonEmpty(values.USANCE_FAUCET_ASSETS),
          amount: values.USANCE_FAUCET_AMOUNT,
          windowSeconds: values.USANCE_FAUCET_WINDOW_HOURS * 3_600,
          horizonUrl: values.USANCE_HORIZON_URL,
          friendbotUrl: values.USANCE_FRIENDBOT_URL ?? null,
          networkPassphrase: values.USANCE_NETWORK_PASSPHRASE,
        };
  return {
    faucet,
    trustProxy: values.USANCE_API_TRUST_PROXY === "true",
    databaseUrl: values.DATABASE_URL,
    host: values.USANCE_API_HOST,
    port: values.USANCE_API_PORT,
    origins: values.USANCE_API_ORIGINS,
    requestsPerMinute: values.USANCE_API_REQUESTS_PER_MINUTE,
  };
}

function required(value: string | undefined, name: string): string {
  if (value === undefined)
    throw new Error(`invalid configuration\n${name}: required with the faucet`);
  return value;
}

function nonEmpty<T>(items: T[]): T[] {
  if (items.length === 0)
    throw new Error("invalid configuration\nUSANCE_FAUCET_ASSETS: required with the faucet");
  return items;
}
