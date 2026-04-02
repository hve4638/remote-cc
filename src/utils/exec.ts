import { spawn } from 'child_process';
import { readFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { getCwd, setCwd } from './cwd.js';

const CWD_FILE = join(tmpdir(), `remote-cc-cwd-${process.pid}`);
const MAX_OUTPUT_BYTES = 100 * 1024; // 100KB

export interface ExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

export function execCommand(
  command: string,
  timeout: number = 120_000,
): Promise<ExecResult> {
  // CC Fork pattern: capture cwd via temp file (not stdout marker)
  // pwd runs regardless of command success via semicolon chaining
  const wrapped = `${command}\n__remote_cc_rc=$?\npwd -P > ${CWD_FILE} 2>/dev/null\nexit $__remote_cc_rc`;

  return new Promise((resolve, reject) => {
    const child = spawn('bash', ['-c', wrapped], {
      cwd: getCwd(),
      timeout,
      env: { ...process.env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    let stdoutBytes = 0;
    let stderrBytes = 0;

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdoutBytes < MAX_OUTPUT_BYTES) {
        stdoutChunks.push(chunk);
        stdoutBytes += chunk.length;
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderrBytes < MAX_OUTPUT_BYTES) {
        stderrChunks.push(chunk);
        stderrBytes += chunk.length;
      }
    });

    child.on('error', (err) => {
      reject(err);
    });

    child.on('close', (code) => {
      // Update cwd from temp file
      try {
        const newCwd = readFileSync(CWD_FILE, 'utf-8').trim();
        if (newCwd) setCwd(newCwd);
        unlinkSync(CWD_FILE);
      } catch {
        // temp file may not exist if command was killed
      }

      let stdout = Buffer.concat(stdoutChunks).toString('utf-8');
      let stderr = Buffer.concat(stderrChunks).toString('utf-8');

      if (stdoutBytes > MAX_OUTPUT_BYTES) {
        stdout += `\n... (output truncated, ${stdoutBytes} bytes total)`;
      }
      if (stderrBytes > MAX_OUTPUT_BYTES) {
        stderr += `\n... (stderr truncated, ${stderrBytes} bytes total)`;
      }

      resolve({
        stdout,
        stderr,
        exitCode: code ?? 1,
      });
    });

    child.stdin.end();
  });
}
