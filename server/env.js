import fs from 'node:fs';
import path from 'node:path';

/**
 * Loads the project .env for the Node backend.
 * Vite loads .env automatically for the frontend; the plain Node server does not.
 * Existing process environment values always take precedence.
 */
const envPath = path.resolve(process.cwd(), '.env');

if (fs.existsSync(envPath)) {
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envPath);
    } catch {
      // Malformed or unreadable .env should not prevent the server from starting.
    }
  } else {
    try {
      const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const eq = line.indexOf('=');
        if (eq < 0) continue;
        const key = line.slice(0, eq).trim();
        if (!key || key in process.env) continue;
        let value = line.slice(eq + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        process.env[key] = value;
      }
    } catch {
      // Ignore unreadable files.
    }
  }
}
