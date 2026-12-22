import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

import { pino } from "pino";

import { decoder } from "./adapters/decode.js";
import { PostgresArchive } from "./adapters/postgres/store.js";
import { RpcSource } from "./adapters/rpc.js";
import { config } from "./config.js";
import { Indexer, IndexerStop } from "./indexer.js";

const log = pino({ name: "usance-indexer" });
const settings = config(process.env);
const source = new RpcSource(settings.rpcUrl);
const archive = await PostgresArchive.connect(settings.databaseUrl);
const decode = decoder({ passphrase: settings.network, rpcUrl: settings.rpcUrl });
const indexer = await Indexer.open(
  source,
  archive,
  decode,
  settings.network,
  settings.contracts,
  settings.startLedger
);

if (process.argv[2] === "rebuild") {
  const folded = await indexer.rebuild();
  log.info({ folded }, "rebuilt every table from the archive");
  await archive.close();
  process.exit(0);
}

const state = { stopped: undefined as string | undefined, latest: 0 };

const health = createServer((request, response) => {
  if (request.method !== "GET" || request.url !== "/health") {
    response.writeHead(404).end();
    return;
  }
  const lag = Math.max(0, state.latest + 1 - indexer.position);
  const healthy = state.stopped === undefined && lag <= settings.maxLagLedgers;
  response.writeHead(healthy ? 200 : 503, { "content-type": "application/json" }).end(
    JSON.stringify({
      healthy,
      position: indexer.position,
      latestLedger: state.latest,
      lag,
      stopped: state.stopped ?? null,
    })
  );
});
health.listen(settings.healthPort);

let backoff = settings.pollMs;
for (;;) {
  try {
    state.latest = (await source.health()).latestLedger;
    const step = await indexer.step();
    backoff = settings.pollMs;
    if (step.kind === "idle") {
      await sleep(settings.pollMs);
      continue;
    }
    log.info({ from: step.from, next: step.next, stored: step.stored.length }, "stored a window");
    for (const event of step.undecoded) {
      log.warn(
        { id: event.id, contract: event.contract },
        "kept an event that does not decode against its contract"
      );
    }
  } catch (error) {
    if (error instanceof IndexerStop) {
      state.stopped = error.message;
      log.fatal({ err: error }, "stopped; the archive is unchanged and needs attention");
      break;
    }
    log.error({ err: error, retryInMs: backoff }, "a round failed; retrying");
    await sleep(backoff);
    backoff = Math.min(backoff * 2, 60_000);
  }
}
