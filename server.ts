import express from 'express';
import { spawn, type ChildProcess } from 'child_process';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DJANGO_PORT = Number(process.env.DJANGO_PORT || 8001);
const FLASK_PORT = Number(process.env.FLASK_ANALYTICS_PORT || 8002);
const DJANGO_BASE = `http://127.0.0.1:${DJANGO_PORT}`;
const FLASK_BASE = `http://127.0.0.1:${FLASK_PORT}`;

let djangoProc: ChildProcess | null = null;
let flaskProc: ChildProcess | null = null;
let shuttingDown = false;

function spawnPythonService(
  label: string,
  args: string[],
  envExtra: Record<string, string>,
  onExitRef: (proc: ChildProcess | null) => void
): ChildProcess {
  const pylibsDir = path.resolve(__dirname, '.pylibs');
  const existingPyPath = process.env.PYTHONPATH ? `${pylibsDir}${path.delimiter}${process.env.PYTHONPATH}` : pylibsDir;
  const pythonBin = process.env.PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3');
  const proc = spawn(pythonBin, args, {
    cwd: __dirname,
    env: {
      ...process.env,
      PYTHONUNBUFFERED: '1',
      PYTHONPATH: existingPyPath,
      ...envExtra,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  proc.stdout?.on('data', (chunk) => {
    const line = chunk.toString().trim();
    if (line) console.log(`[${label}] ${line}`);
  });
  proc.stderr?.on('data', (chunk) => {
    const line = chunk.toString().trim();
    if (line && !line.includes('WARNING: This is a development server')) {
      console.error(`[${label}] ${line}`);
    }
  });

  proc.on('exit', (code) => {
    onExitRef(null);
    if (!shuttingDown) {
      console.warn(`[${label}] exited with code ${code}; restarting in 1500ms...`);
      setTimeout(() => {
        if (!shuttingDown) {
          const restarted = spawnPythonService(label, args, envExtra, onExitRef);
          onExitRef(restarted);
        }
      }, 1500);
    }
  });

  return proc;
}

async function waitForHttpReady(url: string, timeoutMs = 8000): Promise<boolean> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const resp = await fetch(url);
      if (resp.ok) return true;
    } catch {
      // keep polling until service binds
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

function cleanupChildren() {
  shuttingDown = true;
  if (djangoProc && !djangoProc.killed) {
    djangoProc.kill('SIGTERM');
  }
  if (flaskProc && !flaskProc.killed) {
    flaskProc.kill('SIGTERM');
  }
}

process.on('SIGINT', () => {
  cleanupChildren();
  process.exit(0);
});
process.on('SIGTERM', () => {
  cleanupChildren();
  process.exit(0);
});
process.on('exit', cleanupChildren);
