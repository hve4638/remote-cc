import { readFile, writeFile, mkdir } from 'fs/promises';
import { resolve, dirname } from 'path';
import { z } from 'zod/v4';
import type { ToolDefinition } from '../types.js';
import { getCwd } from '../utils/cwd.js';

const inputSchema = z.object({
  file_path: z.string().describe('The absolute or relative path to the file to edit'),
  old_string: z.string().describe('The text to find and replace'),
  new_string: z.string().describe('The replacement text'),
  replace_all: z.boolean().optional().default(false).describe('Replace all occurrences'),
});

export const editTool: ToolDefinition<typeof inputSchema> = {
  name: 'Edit',
  description:
    'Edits a file by replacing old_string with new_string. ' +
    'If old_string is empty and file does not exist, creates a new file with new_string.',
  inputSchema,
  async call(args) {
    const fullPath = resolve(getCwd(), args.file_path);

    // Empty old_string + new file = create
    if (args.old_string === '') {
      const exists = await readFile(fullPath, 'utf-8').catch(() => null);
      if (exists === null) {
        await mkdir(dirname(fullPath), { recursive: true });
        await writeFile(fullPath, args.new_string, 'utf-8');
        return `Created ${args.file_path}`;
      }
      throw new Error(
        'old_string is empty but file already exists. Provide the text to replace.',
      );
    }

    const content = await readFile(fullPath, 'utf-8').catch(() => {
      throw new Error(`File not found: ${args.file_path}`);
    });

    if (!content.includes(args.old_string)) {
      throw new Error(
        `old_string not found in ${args.file_path}. Make sure it matches exactly.`,
      );
    }

    if (!args.replace_all) {
      const count = content.split(args.old_string).length - 1;
      if (count > 1) {
        throw new Error(
          `Found ${count} matches of old_string in ${args.file_path}. ` +
          `Use replace_all: true to replace all, or provide a more specific old_string.`,
        );
      }
    }

    const updated = args.replace_all
      ? content.replaceAll(args.old_string, args.new_string)
      : content.replace(args.old_string, args.new_string);

    await writeFile(fullPath, updated, 'utf-8');
    return `Edited ${args.file_path}`;
  },
};
