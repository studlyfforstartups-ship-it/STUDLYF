import path from 'node:path';
import fs from 'node:fs';

/**
 * Runtime paths only.
 *
 * STUDLYF no longer uses SQLite. `node:sqlite` / DatabaseSync were removed;
 * all persistence goes through store.js → MongoDB. This module is kept so
 * existing imports of UPLOAD_DIR / initSchema remain source-compatible, but
 * it deliberately contains NO database engine and NO database files.
 */

export const UPLOAD_DIR = process.env.STUDLY_UPLOAD_DIR
  ? path.resolve(process.env.STUDLY_UPLOAD_DIR)
  : path.resolve(process.cwd(), 'server/uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

/** Kept for compatibility; MongoDB collections/indexes are created in mongo.js. */
export function initSchema() {
  // Intentionally empty. MongoDB is schemaless; ensureMongoIndexes() in
  // mongo.js owns collection/index creation at startup.
}

/**
 * Hard guard so no legacy code path can silently resurrect SQLite.
 */
export const db = {
  prepare() {
    throw new Error('SQLite has been removed from STUDLYF. Use server/store.js (MongoDB).');
  },
  exec() {
    throw new Error('SQLite has been removed from STUDLYF. Use server/store.js (MongoDB).');
  },
  close() {},
};
