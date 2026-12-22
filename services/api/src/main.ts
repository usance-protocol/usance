import { buildApp } from "./adapters/http.js";
import { PostgresReads } from "./adapters/postgres.js";
import { config } from "./config.js";

const settings = config(process.env);
const reads = new PostgresReads(settings.databaseUrl);
const app = await buildApp(reads, {
  origins: settings.origins,
  requestsPerMinute: settings.requestsPerMinute,
  logLevel: "info",
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void app.close().then(() => reads.close());
  });
}

await app.listen({ host: settings.host, port: settings.port });
