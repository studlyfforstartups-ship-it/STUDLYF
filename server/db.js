/**
 * Compatibility shim. STUDLYF uses MongoDB Atlas + GridFS exclusively.
 * No database engine, no local file storage and no runtime directories.
 */

export function initSchema() {}

export const db = {
  prepare() {
    throw new Error('SQLite has been removed from STUDLYF. Use server/store.js (MongoDB).');
  },
  exec() {
    throw new Error('SQLite has been removed from STUDLYF. Use server/store.js (MongoDB).');
  },
  close() {},
};
