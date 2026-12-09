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

async function startServer() {
  // 1. Start specialized Flask Analytics & Reports processing service
  flaskProc = spawnPythonService(
    'flask-analytics',
    ['flask_analytics/app.py'],
    { FLASK_ANALYTICS_PORT: String(FLASK_PORT) },
    (p) => {
      flaskProc = p;
    }
  );

  // 2. Start primary Django Zero-Database Backend
  djangoProc = spawnPythonService(
    'django-backend',
    ['manage.py', 'runserver', `127.0.0.1:${DJANGO_PORT}`, '--noreload'],
    {
      FLASK_ANALYTICS_URL: FLASK_BASE,
      HABITFORGE_DATA_DIR: path.resolve(__dirname, 'HabitForgeData'),
    },
    (p) => {
      djangoProc = p;
    }
  );

  const [flaskReady, djangoReady] = await Promise.all([
    waitForHttpReady(`${FLASK_BASE}/health`, 6000),
    waitForHttpReady(`${DJANGO_BASE}/api/health`, 8000),
  ]);
  console.log(
    `Python services status -> Django: ${djangoReady ? 'ready' : 'starting'}, Flask Analytics: ${flaskReady ? 'ready' : 'starting'}`
  );

  const app = express();
  app.use(express.raw({ type: '*/*', limit: '10mb' }));

  // Proxy all /api/* requests directly to the Python Django backend on loopback
  app.all('/api/*', async (req, res) => {
    const targetUrl = `${DJANGO_BASE}${req.originalUrl}`;
    const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());

    const headers: Record<string, string> = {};
    if (req.headers['content-type']) {
      headers['content-type'] = String(req.headers['content-type']);
    }
    if (req.headers['accept']) {
      headers['accept'] = String(req.headers['accept']);
    }
    if (req.headers['authorization']) {
      headers['authorization'] = String(req.headers['authorization']);
    }

    try {
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: hasBody && Buffer.isBuffer(req.body) && req.body.length > 0 ? new Uint8Array(req.body) : undefined,
      });

      res.status(upstream.status);
      const ct = upstream.headers.get('content-type');
      if (ct) res.setHeader('Content-Type', ct);
      const cd = upstream.headers.get('content-disposition');
      if (cd) res.setHeader('Content-Disposition', cd);

      const buf = Buffer.from(await upstream.arrayBuffer());
      res.send(buf);
    } catch {
      res.status(503).json({
        error: 'HabitForge Python Django backend is temporarily unavailable. Local browser storage remains active.',
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `HabitForge web app on http://localhost:${PORT} -> Django (${DJANGO_BASE}) + Flask (${FLASK_BASE})`
    );
  });
}

startServer();
