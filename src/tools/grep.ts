import { execFile } from 'child_process';
import { readFile } from 'fs/promises';
import { resolve, relative } from 'path';
import { z } from 'zod/v4';
import { glob } from 'glob';
import type { ToolDefinition } from '../types.js';
import { getCwd } from '../utils/cwd.js';

const MAX_RESULTS = 500;

const inputSchema = z.object({
  pattern: z.string().describe('Regex pattern to search for'),
  path: z.string().optional().describe('File or directory to search in (default: cwd)'),
  glob: z.string().optional().describe('Glob pattern to filter files (e.g. "*.ts")'),
  case_insensitive: z.boolean().optional().default(false).describe('Case insensitive search'),
});

function hasRipgrep(): Promise<boolean> {
  return new Promise((resolve) => {
    execFile('rg', ['--version'], (err) => resolve(!err));
  });
}

function searchWithRipgrep(
  pattern: string,
  searchPath: string,
  globFilter?: string,
  caseInsensitive?: boolean,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const args = ['--hidden', '-n', '--max-columns', '500', '--max-count', '50'];
    if (caseInsensitive) args.push('-i');
    if (globFilter) args.push('--glob', globFilter);
    args.push(pattern, searchPath);

    execFile('rg', args, { maxBuffer: 1024 * 1024 }, (err, stdout) => {
      if (err && !stdout) {
        // exit code 1 = no matches (not an error)
        if ((err as NodeJS.ErrnoException).code === '1' || err.message.includes('exit code 1')) {
          resolve('(no matches found)');
          return;
        }
        reject(err);
        return;
      }
      const lines = stdout.split('\n').filter(Boolean);
      if (lines.length > MAX_RESULTS) {
        resolve(
          lines.slice(0, MAX_RESULTS).join('\n') +
          `\n\n(truncated: showing ${MAX_RESULTS} of ${lines.length}+ matches)`,
        );
      } else {
        resolve(lines.join('\n') || '(no matches found)');
      }
    });
  });
}

async function searchWithNodejs(
  pattern: string,
  searchPath: string,
  globFilter?: string,
  caseInsensitive?: boolean,
): Promise<string> {
  const globPattern = globFilter || '**/*';
  const files = await glob(globPattern, {
    cwd: searchPath,
    nodir: true,
    dot: true,
    absolute: true,
  });

  const flags = caseInsensitive ? 'gi' : 'g';
  const regex = new RegExp(pattern, flags);
  const results: string[] = [];

  for (const file of files) {
    if (results.length >= MAX_RESULTS) break;
    try {
      const content = await readFile(file, 'utf-8');
      const lines = content.split('\n');
      for (let i = 0; i < lines.length; i++) {
        if (results.length >= MAX_RESULTS) break;
        if (regex.test(lines[i]!)) {
          const relPath = relative(searchPath, file);
          results.push(`${relPath}:${i + 1}:${lines[i]}`);
        }
        regex.lastIndex = 0;
      }
    } catch {
      // skip unreadable files
    }
  }

  if (results.length >= MAX_RESULTS) {
    return results.join('\n') + `\n\n(truncated at ${MAX_RESULTS} matches)`;
  }
  return results.join('\n') || '(no matches found)';
}

export const grepTool: ToolDefinition<typeof inputSchema> = {
  name: 'Grep',
  description:
    'Searches file contents using regex. Uses ripgrep if available, falls back to Node.js. ' +
    'Returns matching lines in "file:line:content" format.',
  inputSchema,
  async call(args) {
    const searchPath = args.path ? resolve(getCwd(), args.path) : getCwd();

    if (await hasRipgrep()) {
      return searchWithRipgrep(args.pattern, searchPath, args.glob, args.case_insensitive);
    }
    return searchWithNodejs(args.pattern, searchPath, args.glob, args.case_insensitive);
  },
};
