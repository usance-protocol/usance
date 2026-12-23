import { z } from "zod";

const url = z.url({ protocol: /^https?$/ });

const schema = z.discriminatedUnion("USANCE_DATA", [
  z.object({ USANCE_DATA: z.literal("sample"), USANCE_SITE_URL: url }),
  z.object({
    USANCE_DATA: z.literal("live"),
    USANCE_SITE_URL: url,
    USANCE_API_URL: url,
    USANCE_RPC_URL: url,
  }),
]);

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
