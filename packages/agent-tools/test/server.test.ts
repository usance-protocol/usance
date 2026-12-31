import { InMemoryTransport, type JSONRPCMessage } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import type { Api } from "../src/api.js";
import { createServer } from "../src/server.js";
import { readSettings } from "../src/settings.js";
import type { ToolContext } from "../src/tools.js";

const unused = () => Promise.reject(new Error("not used"));
const api: Api = {
  status: unused,
  markets: async () => [],
  auctions: unused,
  auction: unused,
  rates: unused,
  account: unused,
  vaultLender: unused,
};
const context: ToolContext = {
  api,
  settings: readSettings({}),
  network: unused,
  agent: async () => null,
  now: () => 0,
};

const Discovered = z.object({ supportedVersions: z.array(z.string()) });
const Listed = z.object({ tools: z.array(z.object({ name: z.string() })) });
const Called = z.object({ structuredContent: z.unknown() });
const Initialized = z.object({ protocolVersion: z.string() });

const MODERN = {
  "io.modelcontextprotocol/protocolVersion": "2026-07-28",
  "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
  "io.modelcontextprotocol/clientCapabilities": {},
};

let closers: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const close of closers) await close();
  closers = [];
});

function connect() {
  const [client, server] = InMemoryTransport.createLinkedPair();
  const replies = new Map<number, JSONRPCMessage>();
  client.onmessage = (message) => {
    const id: unknown = Reflect.get(message, "id");
    if (typeof id === "number") replies.set(id, message);
  };
  const handle = serveStdio(() => createServer(context), { transport: server });
  closers.push(() => handle.close());
  const ask = async (id: number, method: string, params?: Record<string, unknown>) => {
    await client.start();
    await client.send({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });
    for (let tries = 0; tries < 50 && !replies.has(id); tries += 1)
      await new Promise((done) => setTimeout(done, 10));
    const reply = replies.get(id);
    if (reply === undefined) throw new Error(`no reply to ${method}`);
    return Reflect.get(reply, "result");
  };
  return { ask, client };
}

describe("the Usance MCP server", () => {
  it("answers a 2026-07-28 client that opens with server/discover", async () => {
    const { ask } = connect();
    const discovered = Discovered.parse(await ask(1, "server/discover", { _meta: MODERN }));
    expect(discovered.supportedVersions).toContain("2026-07-28");
    const listed = Listed.parse(await ask(2, "tools/list", { _meta: MODERN }));
    expect(listed.tools).toHaveLength(11);
    const called = Called.parse(
      await ask(3, "tools/call", {
        name: "usance_markets",
        arguments: {},
        _meta: MODERN,
      })
    );
    expect(called.structuredContent).toEqual({
      summary: "0 markets, 0 paused.",
      data: [],
    });
  });

  it("still serves a 2025-era client that opens with initialize", async () => {
    const { ask, client } = connect();
    const initialized = Initialized.parse(
      await ask(1, "initialize", {
        protocolVersion: "2025-11-25",
        capabilities: {},
        clientInfo: { name: "test", version: "0" },
      })
    );
    expect(initialized.protocolVersion).toBe("2025-11-25");
    await client.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(Listed.parse(await ask(2, "tools/list")).tools).toHaveLength(11);
  });
});
