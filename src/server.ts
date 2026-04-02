import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { toJSONSchema } from 'zod/v4';
import type { ToolDefinition } from './types.js';

export async function startServer(tools: ToolDefinition[]): Promise<void> {
  const server = new Server(
    { name: 'remote-cc', version: '0.1.0' },
    { capabilities: { tools: {} } },
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: tools.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: toJSONSchema(t.inputSchema) as Record<string, unknown>,
    })),
  }));

  server.setRequestHandler(
    CallToolRequestSchema,
    async ({ params }) => {
      const tool = tools.find((t) => t.name === params.name);
      if (!tool) {
        throw new Error(`Tool "${params.name}" not found`);
      }
      try {
        const parsed = tool.inputSchema.parse(params.arguments ?? {});
        const result = await tool.call(parsed);
        return { content: [{ type: 'text' as const, text: result }] };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return {
          isError: true,
          content: [{ type: 'text' as const, text: message }],
        };
      }
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
