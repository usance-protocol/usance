#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { usanceApi } from "./api.js";
import { loadAgent, type Agent } from "./agent.js";
import { loadNetwork, type Network } from "./chain.js";
import { readSettings } from "./settings.js";
import { createServer } from "./server.js";
import { tools, type ToolContext } from "./tools.js";

async function main() {
  const settings = readSettings(process.env);
  const api = usanceApi(settings.apiUrl);
  let network: Promise<Network> | null = null;
  let agent: Promise<Agent> | null = null;
  const context: ToolContext = {
    api,
    settings,
    network: () => {
      network ??= loadNetwork(api, settings).catch((error: unknown) => {
        network = null;
        throw error;
      });
      return network;
    },
    agent: () => {
      const configured = settings.agent;
      if (configured === null) return Promise.resolve(null);
      agent ??= (async () => {
        const purchase = [...new Set((await api.markets()).map((market) => market.purchase))];
        const usdc = purchase[0];
        if (purchase.length !== 1 || usdc === undefined) {
          throw new Error("Usance's markets do not share one USDC.");
        }
        return loadAgent(await context.network(), configured, usdc);
      })().catch((error: unknown) => {
        agent = null;
        throw error;
      });
      return agent;
    },
    now: () => Math.floor(Date.now() / 1000),
  };
  serveStdio(() => createServer(context), { onerror: (error) => console.error(error.message) });
  console.error(`Usance agent tools ready: ${tools.length} tools, API ${settings.apiUrl}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
