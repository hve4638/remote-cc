import { writeFile, mkdir, stat } from 'fs/promises';
import { resolve, dirname } from 'path';
import { z } from 'zod/v4';
import type { ToolDefinition } from '../types.js';
import { getCwd } from '../utils/cwd.js';

const inputSchema = z.object({
  file_path: z.string().describe('The absolute or relative path to the file to write'),
  content: z.string().describe('The content to write to the file'),
});

export const writeTool: ToolDefinition<typeof inputSchema> = {
  name: 'Write',
  description:
    'Writes content to a file. Creates parent directories automatically. ' +
    'Overwrites existing files.',
  inputSchema,
  async call(args) {
    const fullPath = resolve(getCwd(), args.file_path);
    const dir = dirname(fullPath);

    const existed = await stat(fullPath).then(() => true).catch(() => false);

    await mkdir(dir, { recursive: true });
    await writeFile(fullPath, args.content, 'utf-8');

    return existed
      ? `Updated ${args.file_path}`
      : `Created ${args.file_path}`;
  },
};
