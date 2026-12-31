#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { usanceApi } from "./api.js";
import { loadAgent, type Agent } from "./agent.js";
import { loadNetwork, type Network } from "./chain.js";
import { readSettings } from "./settings.js";
import { call, tools, type Tool, type ToolContext } from "./tools.js";

function register<S extends z.ZodObject>(server: McpServer, context: ToolContext, tool: Tool<S>) {
  const schema: z.ZodObject = tool.input;
  server.registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: schema,
      annotations: { readOnlyHint: tool.readOnly, destructiveHint: false, openWorldHint: true },
    },
    async (args) => {
      try {
        const result = await call(tool, context, args);
        return {
          content: [
            {
              type: "text" as const,
              text: `${result.summary}\n\n${JSON.stringify(result.data, null, 2)}`,
            },
          ],
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text" as const, text: message }] };
      }
    }
  );
}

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
  const server = new McpServer({ name: "usance", version: "0.0.0" });
  for (const tool of tools) register(server, context, tool);
  await server.connect(new StdioServerTransport());
  console.error(`Usance agent tools ready: ${tools.length} tools, API ${settings.apiUrl}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
