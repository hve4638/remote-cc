import type { z } from 'zod/v4';

export interface ToolDefinition<T extends z.ZodType = z.ZodType> {
  name: string;
  description: string;
  inputSchema: T;
  call: (args: z.infer<T>) => Promise<string>;
}
