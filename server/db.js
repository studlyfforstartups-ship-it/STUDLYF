import './env.js';
import fs from 'node:fs';
import path from 'node:path';
import { isGridFsConfigured } from './services/gridfsStorage.js';
import { executeSql } from './services/mongoSqlEngine.js';
import { ensureMongoIndexes } from './services/mongoSchema.js';
import { seedPublicReferenceData as seedReferenceData } from './services/seedReference.js';

/**
 * STUDLYF Database Facade
 * -----------------------
 * Production: MongoDB Atlas is the ONLY source of truth for application
 * records (users, grants, founder_stories, cms_content, audit_logs,
 * uploaded_documents metadata, etc.); MongoDB GridFS stores media bytes.
 * The SQLite adapter module is never imported when MongoDB is active, so
 * server/data/studylf.db is not opened or required in production.
 *
 * Local development / tests: when MONGODB_URI is absent, a clearly documented
 * SQLite fallback provides the same async `db` API. No dual writes occur.
 */
export const DB_BACKEND =
  process.env.STUDLYF_DB_BACKEND === 'mongodb' ||
  (isGridFsConfigured() && process.env.STUDLYF_DB_BACKEND !== 'sqlite')
    ? 'mongodb'
    : 'sqlite';

export const UPLOAD_DIR = path.resolve(process.cwd(), 'server/uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

async function getSqliteAdapter() {
  return import('./services/sqliteAdapter.js');
}

function createMongoFacade() {
  return {
    prepare(sql) {
      return {
        get: (...params) => executeSql(sql, params, 'get'),
        all: (...params) => executeSql(sql, params, 'all'),
        run: (...params) => executeSql(sql, params, 'run'),
      };
    },
    exec: (sql) => executeSql(sql, [], 'all'),
  };
}

function createSqliteAsyncFacade() {
  return {
    prepare(sql) {
      return {
        get: async (...params) => (await getSqliteAdapter()).db.prepare(sql).get(...params),
        all: async (...params) => (await getSqliteAdapter()).db.prepare(sql).all(...params),
        run: async (...params) => (await getSqliteAdapter()).db.prepare(sql).run(...params),
      };
    },
    exec: async (sql) => (await getSqliteAdapter()).db.exec(sql),
  };
}

export const db = DB_BACKEND === 'mongodb' ? createMongoFacade() : createSqliteAsyncFacade();

export async function initSchema() {
  if (DB_BACKEND === 'sqlite') return (await getSqliteAdapter()).initSchema();
  return ensureMongoIndexes();
}

export async function seedPublicReferenceData() {
  return seedReferenceData(db);
}
