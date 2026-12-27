import pg from "pg";

import type { GrantStore } from "../ports/faucet.js";

export class PostgresGrants implements GrantStore {
  readonly #pool: pg.Pool;

  constructor(url: string) {
    this.#pool = new pg.Pool({ connectionString: url, max: 2 });
  }

  async migrate(): Promise<void> {
    await this.#pool.query(`
      create table if not exists faucet.grants (
        id bigserial primary key,
        address text not null,
        ip text not null,
        at timestamptz not null default now(),
        hash text
      );
      create index if not exists grants_address_at on faucet.grants (address, at);
      create index if not exists grants_ip_at on faucet.grants (ip, at);
    `);
  }

  async reserve(address: string, ip: string, windowSeconds: number): Promise<number | null> {
    const client = await this.#pool.connect();
    try {
      await client.query("begin");
      await client.query("lock table faucet.grants in share row exclusive mode");
      const recent = await client.query(
        `select 1 from faucet.grants
          where (address = $1 or ip = $2) and at > now() - make_interval(secs => $3)
          limit 1`,
        [address, ip, windowSeconds]
      );
      if (recent.rowCount !== 0) {
        await client.query("rollback");
        return null;
      }
      const inserted = await client.query<{ id: string }>(
        "insert into faucet.grants (address, ip) values ($1, $2) returning id",
        [address, ip]
      );
      await client.query("commit");
      const id = inserted.rows[0]?.id;
      if (id === undefined) throw new Error("the faucet reservation returned no id");
      return Number(id);
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }

  async confirm(id: number, hash: string): Promise<void> {
    await this.#pool.query("update faucet.grants set hash = $2 where id = $1", [id, hash]);
  }

  async release(id: number): Promise<void> {
    await this.#pool.query("delete from faucet.grants where id = $1", [id]);
  }

  async close(): Promise<void> {
    await this.#pool.end();
  }
}
