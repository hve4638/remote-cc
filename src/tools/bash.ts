import { z } from 'zod/v4';
import type { ToolDefinition } from '../types.js';
import { execCommand } from '../utils/exec.js';

const inputSchema = z.object({
  command: z.string().describe('The bash command to execute'),
  timeout: z.number().optional().default(120000).describe('Timeout in milliseconds'),
});

export const bashTool: ToolDefinition<typeof inputSchema> = {
  name: 'Bash',
  description:
    'Executes a bash command and returns stdout/stderr. ' +
    'The working directory persists between commands (cd is tracked). ' +
    'Shell state (env vars, aliases) does not persist between calls.',
  inputSchema,
  async call(args) {
    const { stdout, stderr, exitCode } = await execCommand(
      args.command,
      args.timeout,
    );

    const parts: string[] = [];
    if (stdout.trim()) parts.push(stdout.trimEnd());
    if (stderr.trim()) parts.push(`[stderr]\n${stderr.trimEnd()}`);
    if (exitCode !== 0) parts.push(`[exit code: ${exitCode}]`);

    return parts.join('\n') || '(no output)';
  },
};
