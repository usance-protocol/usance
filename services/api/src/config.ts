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
    databaseUrl: values.DATABASE_URL,
    host: values.USANCE_API_HOST,
    port: values.USANCE_API_PORT,
    origins: values.USANCE_API_ORIGINS,
    requestsPerMinute: values.USANCE_API_REQUESTS_PER_MINUTE,
  };
}
