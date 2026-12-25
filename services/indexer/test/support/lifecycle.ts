import { randomBytes } from "node:crypto";

import { StrKey } from "@stellar/stellar-sdk";

import { decoder } from "../../src/adapters/decode.js";
import { PostgresArchive } from "../../src/adapters/postgres/store.js";
import { Indexer } from "../../src/indexer.js";
import { contracts, network, rawEvents } from "./fixture.js";
import { FixtureSource } from "./source.js";

export const lifecycleContracts = contracts;

export async function foldLifecycle(databaseUrl: string): Promise<void> {
  const archive = await PostgresArchive.connect(databaseUrl);
  try {
    const indexer = await Indexer.open(
      new FixtureSource(),
      archive,
      decoder(network),
      network.passphrase,
      {
        auction: contracts.auction,
        locker: contracts.locker,
        rateFeed: contracts.rateFeed,
        oracleGuard: StrKey.encodeContract(randomBytes(32)),
        timelock: StrKey.encodeContract(randomBytes(32)),
        lendVault: StrKey.encodeContract(randomBytes(32)),
      },
      Math.min(...rawEvents.map((event) => event.ledger))
    );
    for (let steps = 0; steps < 100; steps += 1) {
      if ((await indexer.step()).kind === "idle") {
        return;
      }
    }
    throw new Error("the indexer never caught up with the recorded run");
  } finally {
    await archive.close();
  }
}
