import { z } from "zod";

const url = z.url({ protocol: /^https?$/ });

const schema = z.object({
  USANCE_SITE_URL: url,
  USANCE_RPC_URL: url.default("https://soroban-testnet.stellar.org"),
});

export type ServerEnv = z.infer<typeof schema>;

export function serverEnv(): ServerEnv {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`
    );
    throw new Error(`invalid configuration\n${problems.join("\n")}`);
  }
  return parsed.data;
}
