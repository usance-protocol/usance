import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

import { rpc } from "@stellar/stellar-sdk";
import { lendVault } from "@usance/sdk";
import { pino } from "pino";

import { holdsNoRole, RpcChainReader, RpcNetwork, RpcSubmitter } from "./adapters/rpc.js";
import { RpcRent } from "./adapters/rent.js";
import { ApiVaultHistory } from "./adapters/history.js";
import { readSecret } from "./adapters/secret.js";
import { DrandSeals } from "./adapters/seals.js";
import { config } from "./config.js";
import { key } from "./domain/plan.js";
import { Keeper } from "./keeper.js";

const log = pino({ name: "usance-keeper" });
const settings = config(process.env);
const keypair = await readSecret(settings.secretFile);
const operator = keypair.publicKey();

const roles = await holdsNoRole(settings.connection, settings.contracts, operator);
if (roles.length > 0) {
  log.fatal(
    { operator, roles },
    "the keeper key holds a role in a Usance contract; refusing to run"
  );
  process.exit(1);
}

const vaultConfig = await new lendVault.Client({
  contractId: settings.contracts.lendVault,
  networkPassphrase: settings.connection.passphrase,
  rpcUrl: settings.connection.rpcUrl,
  allowHttp: new URL(settings.connection.rpcUrl).protocol === "http:",
}).config();
if (vaultConfig.result.auction !== settings.contracts.auction) {
  log.fatal({ vault: settings.contracts.lendVault }, "the lend vault serves a different auction");
  process.exit(1);
}

const network = new RpcNetwork(settings.connection, 1_000);
const keeper = new Keeper(
  new RpcChainReader(settings.connection, settings.contracts, operator),
  new RpcSubmitter(settings.connection, settings.contracts, keypair, settings.fees, network),
  settings.limits,
  () => Date.now(),
  {
    rent: new RpcRent(
      settings.connection,
      new rpc.Server(settings.connection.rpcUrl, {
        allowHttp: new URL(settings.connection.rpcUrl).protocol === "http:",
      }),
      keypair,
      network,
      settings.rent.ceiling
    ),
    everyLedgers: settings.rent.everyLedgers,
    contracts: settings.contracts,
  },
  {
    passphrase: settings.connection.passphrase,
    auction: settings.contracts.auction,
    seals: new DrandSeals(settings.drand.relays, settings.drand.agreement),
    vault: {
      address: settings.contracts.lendVault,
      asset: vaultConfig.result.asset,
      history: new ApiVaultHistory(settings.apiUrl),
    },
  }
);

const state = { problems: ["no cycle has finished yet"], ledger: 0, tracked: 0 };

const health = createServer((request, response) => {
  if (request.method !== "GET" || request.url !== "/health") {
    response.writeHead(404).end();
    return;
  }
  const healthy = state.problems.length === 0;
  response.writeHead(healthy ? 200 : 503, { "content-type": "application/json" }).end(
    JSON.stringify({
      healthy,
      operator,
      ledger: state.ledger,
      tracked: state.tracked,
      problems: state.problems,
    })
  );
});
health.listen(settings.healthPort);
log.info({ operator, port: settings.healthPort }, "keeper started");

let backoff = settings.pollMs;
let lastLedger = 0;
for (;;) {
  try {
    const report = await keeper.cycle();
    backoff = settings.pollMs;
    state.problems = report.problems;
    state.ledger = report.ledger.sequence;
    state.tracked = report.tracked;
    for (const { job, outcome } of report.attempts) {
      const entry = { job: key(job), ...outcome };
      if (outcome.kind === "landed") {
        log.info(entry, "sent");
      } else if (outcome.kind === "refused") {
        log.debug(entry, "not due");
      } else {
        log.warn(entry, "due but not done");
      }
    }
    if (report.rent !== null) {
      log.info(
        {
          extended: report.rent.extended,
          paid: report.rent.paid.toString(),
          dailyCost: report.rent.dailyCost.toString(),
        },
        "paid rent"
      );
    }
    for (const problem of report.problems) {
      log.warn({ problem }, "unhealthy");
    }
    if (report.ledger.sequence === lastLedger || report.attempts.length === 0) {
      await sleep(settings.pollMs);
    }
    lastLedger = report.ledger.sequence;
  } catch (error) {
    state.problems = [
      `the last cycle failed: ${error instanceof Error ? error.message : String(error)}`,
    ];
    log.error({ err: error, retryInMs: backoff }, "a cycle failed; retrying");
    await sleep(backoff);
    backoff = Math.min(backoff * 2, 60_000);
  }
}
