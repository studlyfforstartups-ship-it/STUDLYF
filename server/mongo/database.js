import { MongoClient } from 'mongodb';
import { MongoSqlEngine } from './sqlEngine.js';

/**
 * Asynchronous MongoDB facade exposing the same prepare/exec contract as the
 * local SQLite DatabaseSync used by STUDLYF routes.
 *
 * - One MongoDB collection per former SQLite table.
 * - Stable string `_id` preserves all existing record IDs and references.
 * - Transactions are used on Atlas replica sets when available, with a
 *   sequential fallback for local standalone instances.
 */
export class MongoDatabase {
  constructor(client, dbName) {
    this.client = client;
    this.dbName = dbName;
    this.db = client.db(dbName);
    this.engine = new MongoSqlEngine(client, dbName);
    this.txQueue = null;
  }

  prepare(sql) {
    const engine = this.engine;
    const db = this;
    return {
      all(...args) {
        const { params, named } = normalizeArgs(args);
        return db._withTxOrDirect(async () => (await engine.runSql(sql, params, named)).rows);
      },
      get(...args) {
        const { params, named } = normalizeArgs(args);
        return db._withTxOrDirect(async () => {
          const res = await engine.runSql(sql, params, named);
          return res.rows[0] || undefined;
        });
      },
      run(...args) {
        const { params, named } = normalizeArgs(args);
        return db._withTxOrDirect(() => engine.runSql(sql, params, named));
      },
    };
  }

  async _withTxOrDirect(fn) {
    if (this.txQueue) {
      // Queue writes during an explicit transaction block; return a benign
      // result because existing code does not read uncommitted rows inside BEGIN.
      this.txQueue.push(fn);
      return { changes: 0, rows: [], insertedIds: [] };
    }
    return fn();
  }

  async exec(sql) {
    const trimmed = String(sql || '').trim();
    if (!trimmed) return;
    const upper = trimmed.toUpperCase();
    if (upper.startsWith('BEGIN')) {
      if (!this.txQueue) this.txQueue = [];
      return;
    }
    if (upper.startsWith('COMMIT')) {
      const queue = this.txQueue;
      this.txQueue = null;
      if (!queue?.length) return;
      const topologyType = this.client.topology?.description?.type;
      if (topologyType === 'Single') {
        // Standalone local MongoDB has no replica-set transactions; apply sequentially.
        for (const fn of queue) await fn();
        return;
      }
      const session = this.client.startSession();
      try {
        await session.withTransaction(async () => {
          this.engine.session = session;
          for (const fn of queue) await fn();
        });
      } catch (err) {
        if (/Transaction numbers are only allowed|does not support retryable writes/i.test(err?.message)) {
          this.engine.session = null;
          for (const fn of queue) await fn();
        } else {
          throw err;
        }
      } finally {
        this.engine.session = null;
        await session.endSession();
      }
      return;
    }
    if (upper.startsWith('ROLLBACK')) {
      this.txQueue = null;
      return;
    }
    if (upper.startsWith('PRAGMA') || upper.startsWith('CREATE TABLE') || upper.startsWith('CREATE INDEX') || upper.startsWith('CREATE UNIQUE INDEX')) {
      // Schema and indexes are managed by initSchemaMongo() / migrate:mongodb.
      return;
    }
    // Any other exec'd SQL (none in current app outside db.js migrations)
    throw new Error(`Unsupported exec() SQL in MongoDB mode: ${trimmed.slice(0, 80)}`);
  }
}

function normalizeArgs(args) {
  if (args.length === 1 && args[0] && typeof args[0] === 'object' && !Array.isArray(args[0])) {
    return { params: [], named: args[0] };
  }
  return { params: Array.isArray(args[0]) ? args[0] : args, named: {} };
}
