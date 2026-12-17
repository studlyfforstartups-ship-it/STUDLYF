/**
 * STUDLYF production data-access layer.
 *
 * Every persistent application read/write goes through this module. It is
 * backed exclusively by MongoDB (official driver in production, the test-only
 * in-memory MongoDB-compatible store when MONGODB_TEST_MODE=1).
 *
 * There is no SQLite fallback and no file-based persistence here.
 */

import crypto from 'node:crypto';
import { mongoCollection, getMongoClient, isMongoTestMode } from './mongo.js';

export function newId(prefix = 'id') {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function now() {
  return new Date().toISOString();
}

/** Case-insensitive substring matcher compatible with both driver and test store. */
export function like(value) {
  const escaped = String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return { $regex: new RegExp(escaped, 'i') };
}

function col(name) {
  return mongoCollection(name);
}

export async function findOne(name, filter = {}, options = {}) {
  return col(name).findOne(filter, options);
}

/** Returns a plain array. options: { sort, skip, limit, projection }. */
export async function find(name, filter = {}, options = {}) {
  let cursor = col(name).find(filter, options.projection ? { projection: options.projection } : {});
  if (options.sort) cursor = cursor.sort(options.sort);
  if (options.skip) cursor = cursor.skip(options.skip);
  if (options.limit) cursor = cursor.limit(options.limit);
  return cursor.toArray();
}

export async function insertOne(name, doc) {
  const copy = { ...doc };
  const result = await col(name).insertOne(copy);
  return { ...copy, _id: result.insertedId };
}

export async function insertMany(name, docs) {
  const copies = docs.map((d) => ({ ...d }));
  const result = await col(name).insertMany(copies);
  return copies.map((d, i) => ({ ...d, _id: result.insertedIds?.[i] ?? d._id }));
}

export async function updateOne(name, filter, update, options = {}) {
  return col(name).updateOne(filter, update, options);
}

export async function updateMany(name, filter, update, options = {}) {
  return col(name).updateMany(filter, update, options);
}

export async function replaceOne(name, filter, replacement, options = {}) {
  return col(name).replaceOne(filter, replacement, options);
}

export async function deleteOne(name, filter = {}) {
  return col(name).deleteOne(filter);
}

export async function deleteMany(name, filter = {}) {
  return col(name).deleteMany(filter);
}

export async function count(name, filter = {}) {
  return col(name).countDocuments(filter);
}

export async function distinct(name, field, filter = {}) {
  return col(name).distinct(field, filter);
}

export async function aggregate(name, pipeline = []) {
  return col(name).aggregate(pipeline).toArray();
}

/**
 * Runs `fn` inside a MongoDB transaction. In test mode the in-memory store
 * applies operations sequentially (its own atomicity model).
 */
export async function withTransaction(fn) {
  const client = getMongoClient();
  if (!client || isMongoTestMode()) return fn();
  const session = client.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

/** Convenience: upsert a document identified by a stable filter. */
export async function upsert(name, filter, doc) {
  return updateOne(name, filter, { $set: doc }, { upsert: true });
}
