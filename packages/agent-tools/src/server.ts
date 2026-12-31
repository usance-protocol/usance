import { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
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
          structuredContent: { summary: result.summary, data: result.data },
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { isError: true, content: [{ type: "text" as const, text: message }] };
      }
    }
  );
}

export function createServer(context: ToolContext): McpServer {
  const server = new McpServer(
    { name: "usance", version: "0.0.0" },
    { capabilities: { tools: {} } }
  );
  for (const tool of tools) register(server, context, tool);
  return server;
}
