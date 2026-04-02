import { glob } from 'glob';
import { resolve, relative } from 'path';
import { z } from 'zod/v4';
import type { ToolDefinition } from '../types.js';
import { getCwd } from '../utils/cwd.js';

const MAX_RESULTS = 100;

const inputSchema = z.object({
  pattern: z.string().describe('Glob pattern to match files (e.g. "**/*.ts")'),
  path: z.string().optional().describe('Directory to search in (default: cwd)'),
});

export const globTool: ToolDefinition<typeof inputSchema> = {
  name: 'Glob',
  description:
    'Finds files matching a glob pattern. Returns up to 100 file paths sorted by path.',
  inputSchema,
  async call(args) {
    const searchDir = args.path ? resolve(getCwd(), args.path) : getCwd();

    const files = await glob(args.pattern, {
      cwd: searchDir,
      nodir: true,
      dot: true,
      absolute: true,
    });

    files.sort();

    const truncated = files.length > MAX_RESULTS;
    const limited = files.slice(0, MAX_RESULTS);
    const relativePaths = limited.map((f) => relative(getCwd(), f));

    let result = relativePaths.join('\n');
    if (truncated) {
      result += `\n\n(truncated: showing ${MAX_RESULTS} of ${files.length} files)`;
    }

    return result || '(no files found)';
  },
};
