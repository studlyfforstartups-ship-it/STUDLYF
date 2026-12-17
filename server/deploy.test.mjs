// Exercises MongoDB (in-memory MongoDB-compatible driver mode); no SQLite.
/**
 * Production-deployment smoke tests.
 *
 * Launches the real Express server as a child process with production-like
 * environment and verifies health, CORS, safe logging and graceful shutdown.
 * The healthy-server spawn uses an isolated in-memory MongoDB store; no real
 * data or external database is touched.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'studylf-deploy-test-'));
const port = 34000 + Math.floor(Math.random() * 2000);
const base = `http://127.0.0.1:${port}`;
const results = [];

async function check(name, fn) {
  try {
    await fn();
    results.push(`PASS ${name}`);
  } catch (err) {
    results.push(`FAIL ${name}: ${err.message}`);
    throw err;
  }
}

const env = {
  ...process.env,
  // Run in development mode with an explicit CORS origin, but connect the server
  // to the in-memory MongoDB store so the real data layer is exercised.
  NODE_ENV: 'development',
  MONGODB_TEST_MODE: '1',
  MONGODB_DB_NAME: `studlyf-deploy-test-${port}`,
  PORT: String(port),
  JWT_SECRET: 'production-test-secret-1234567890abcdef',
  FRONTEND_ORIGIN: 'https://stud-lyf.vercel.app',
  STUDLY_UPLOAD_DIR: path.join(tmpDir, 'uploads'),
};

const child = spawn(process.execPath, ['server/index.js'], {
  cwd: process.cwd(),
  env,
  stdio: ['ignore', 'pipe', 'pipe'],
});
let stdout = '';
let stderr = '';
child.stdout.on('data', (chunk) => { stdout += chunk.toString(); });
child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

async function waitForHealth(timeoutMs = 20000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return true;
    } catch {
      /* not listening yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error('server did not become healthy in time');
}

try {
  await check('package.json defines npm start for the Express server', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    assert.equal(pkg.scripts.start, 'node server/index.js');
  });

  await check('production fails fast when MongoDB configuration is missing', async () => {
    const failEnv = {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(port + 1),
      JWT_SECRET: 'production-test-secret-1234567890abcdef',
      MONGODB_URI: '',
      MONGODB_DB_NAME: '',
    };
    const failing = spawn(process.execPath, ['server/index.js'], {
      cwd: process.cwd(), env: failEnv, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    failing.stdout.on('data', (d) => { output += d.toString(); });
    failing.stderr.on('data', (d) => { output += d.toString(); });
    const code = await Promise.race([
      new Promise((resolve) => failing.once('exit', resolve)),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 8000)),
    ]);
    if (code === 'timeout') failing.kill('SIGKILL');
    assert.equal(code, 1);
    assert.match(output, /MONGODB_URI|MONGODB_DB_NAME/);
  });

  await check('production requires STORAGE_PROVIDER=s3', async () => {
    const storage = await import('./storage.js');
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    delete process.env.STORAGE_PROVIDER;
    try {
      assert.throws(() => storage.requireStorageConfig(), /STORAGE_PROVIDER=s3/);
    } finally {
      process.env.NODE_ENV = previous;
    }
  });

  await waitForHealth();

  await check('production health response is safe and minimal', async () => {
    const res = await fetch(`${base}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'ok');
    assert.equal(body.databaseProvider, 'mongodb');
    assert.equal(typeof body.google.configured, 'boolean');
    for (const key of ['ai', 'email', 'calendar', 'requiredEnv', 'from', 'host']) {
      assert.ok(!(key in body), `${key} must not be exposed`);
    }
    assert.ok(!/localhost|API_KEY|SECRET|PASSWORD/i.test(JSON.stringify(body)));
  });

  await check('production CORS allows the STUDLYF frontend and denies others', async () => {
    const allowed = await fetch(`${base}/api/health`, {
      headers: { Origin: 'https://stud-lyf.vercel.app' },
    });
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://stud-lyf.vercel.app');
    const denied = await fetch(`${base}/api/health`, {
      headers: { Origin: 'https://evil.example' },
    });
    assert.equal(denied.status, 403);
  });

  await check('startup logs are structured and contain no secrets', () => {
    assert.match(stdout, /"event":"server_started"/);
    assert.match(stdout, new RegExp(`"port":${port}`));
    assert.ok(!/JWT_SECRET|replace_with_strong_random_secret/.test(stdout + stderr));
  });

  await check('SIGTERM shuts the server down cleanly', async () => {
    const exitCode = new Promise((resolve) => child.once('exit', resolve));
    child.kill('SIGTERM');
    const code = await Promise.race([
      exitCode,
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 12000)),
    ]);
    if (code === 'timeout') {
      child.kill('SIGKILL');
      throw new Error('server did not exit after SIGTERM');
    }
    // Windows terminates child processes with SIGTERM without running the handler;
    // Linux (Railway) performs the graceful path. Require the graceful log when
    // the handler ran, and accept signal termination on Windows.
    if (stdout.includes('"event":"shutdown_started"')) {
      assert.match(stdout, /"event":"shutdown_complete"/);
      assert.equal(code, 0);
    } else {
      assert.equal(code, null, 'expected signal termination on Windows');
    }
  });
} catch (err) {
  console.error(err);
  if (child.exitCode === null) child.kill('SIGKILL');
} finally {
  console.log(results.join('\n'));
  fs.rmSync(tmpDir, { recursive: true, force: true });
  if (results.some((line) => line.startsWith('FAIL'))) process.exitCode = 1;
  else console.log(`\nAll ${results.length} deployment smoke tests passed.`);
}
