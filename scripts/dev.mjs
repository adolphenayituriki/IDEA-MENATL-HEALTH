import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

const children = new Set();
let shuttingDown = false;

function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill();
  }
  process.exit(exitCode);
}

function start(name, workspace) {
  const child = spawn(`${npmCommand} run dev --workspace ${workspace}`, {
    cwd: root,
    stdio: 'inherit',
    shell: true
  });
  children.add(child);
  child.on('error', (error) => {
    console.error(`[${name}] failed to start:`, error.message);
    shutdown(1);
  });
  child.on('exit', (code, signal) => {
    children.delete(child);
    if (shuttingDown) return;
    if (signal) {
      console.error(`[${name}] stopped by ${signal}`);
      shutdown(1);
      return;
    }
    if (code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });
  return child;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

start('server', 'server');
start('client', 'client');
