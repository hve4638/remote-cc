import { existsSync } from 'fs';

let currentCwd: string = process.cwd();

export function getCwd(): string {
  return currentCwd;
}

export function setCwd(newPath: string): void {
  if (existsSync(newPath)) {
    currentCwd = newPath;
  }
}
