import { readFile, stat } from 'fs/promises';
import { resolve } from 'path';
import { z } from 'zod/v4';
import type { ToolDefinition } from '../types.js';
import { getCwd } from '../utils/cwd.js';

const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2MB

const inputSchema = z.object({
  file_path: z.string().describe('The absolute or relative path to the file to read'),
  offset: z.number().optional().describe('Line number to start reading from (0-based)'),
  limit: z.number().optional().describe('Number of lines to read'),
});

export const readTool: ToolDefinition<typeof inputSchema> = {
  name: 'Read',
  description:
    'Reads a file from the filesystem. Returns file contents with line numbers. ' +
    'Use offset and limit to read specific portions of large files.',
  inputSchema,
  async call(args) {
    const fullPath = resolve(getCwd(), args.file_path);

    const fileStat = await stat(fullPath).catch(() => null);
    if (!fileStat) {
      throw new Error(`File not found: ${args.file_path}`);
    }
    if (!fileStat.isFile()) {
      throw new Error(`Not a file: ${args.file_path}`);
    }
    if (fileStat.size > MAX_FILE_SIZE) {
      throw new Error(
        `File too large (${(fileStat.size / 1024 / 1024).toFixed(1)}MB). ` +
        `Maximum is ${MAX_FILE_SIZE / 1024 / 1024}MB. Use offset/limit to read portions.`,
      );
    }

    const content = await readFile(fullPath, 'utf-8');
    const allLines = content.split('\n');

    const start = args.offset ?? 0;
    const end = args.limit ? start + args.limit : allLines.length;
    const lines = allLines.slice(start, end);

    const numbered = lines.map((line, i) => `${start + i + 1}\t${line}`);
    return numbered.join('\n');
  },
};
