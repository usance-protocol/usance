import { randomBytes } from "node:crypto";

import pg from "pg";

export interface TestDatabase {
  url: string;
  drop(): Promise<void>;
}

export async function testDatabase(): Promise<TestDatabase> {
  const admin = process.env.USANCE_TEST_DATABASE_URL;
  if (admin === undefined || admin === "") {
    throw new Error(
      "USANCE_TEST_DATABASE_URL is not set: the indexer's tests need a real Postgres 18 (see CONTRIBUTING.md)"
    );
  }
  const name = `usance_test_${randomBytes(6).toString("hex")}`;
  const client = new pg.Client({ connectionString: admin });
  await client.connect();
  await client.query(`create database ${name}`);
  await client.end();
  const url = new URL(admin);
  url.pathname = `/${name}`;
  return {
    url: url.toString(),
    async drop() {
      const cleanup = new pg.Client({ connectionString: admin });
      await cleanup.connect();
      await cleanup.query(`drop database if exists ${name} with (force)`);
      await cleanup.end();
    },
  };
}
