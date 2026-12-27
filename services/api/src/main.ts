import { readFileSync } from "node:fs";

import { Keypair } from "@stellar/stellar-sdk";

import { buildApp } from "./adapters/http.js";
import { PostgresGrants } from "./adapters/postgres-grants.js";
import { PostgresReads } from "./adapters/postgres.js";
import { StellarFaucet } from "./adapters/stellar-faucet.js";
import { config } from "./config.js";
import { FaucetService } from "./faucet/service.js";

const settings = config(process.env);
const reads = new PostgresReads(settings.databaseUrl);

let grants: PostgresGrants | null = null;
let faucet: FaucetService | null = null;
if (settings.faucet !== null) {
  const distributor = Keypair.fromSecret(readFileSync(settings.faucet.secretFile, "utf8").trim());
  const chain = new StellarFaucet({
    horizonUrl: settings.faucet.horizonUrl,
    networkPassphrase: settings.faucet.networkPassphrase,
    distributor,
    assets: settings.faucet.assets,
    friendbotUrl: settings.faucet.friendbotUrl,
  });
  grants = new PostgresGrants(settings.faucet.databaseUrl);
  await grants.migrate();
  await chain.ready();
  faucet = new FaucetService(chain, grants, {
    amount: settings.faucet.amount,
    decimals: 7,
    windowSeconds: settings.faucet.windowSeconds,
  });
  console.log(`faucet on: distributor ${distributor.publicKey()}`);
}

const app = await buildApp(reads, {
  origins: settings.origins,
  requestsPerMinute: settings.requestsPerMinute,
  logLevel: "info",
  trustProxy: settings.trustProxy,
  faucet,
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void app
      .close()
      .then(() => reads.close())
      .then(() => grants?.close());
  });
}

await app.listen({ host: settings.host, port: settings.port });
