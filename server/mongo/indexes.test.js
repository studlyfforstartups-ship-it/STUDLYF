import test from 'node:test';
import assert from 'node:assert/strict';
import { MongoClient } from 'mongodb';
import { MongoMemoryServer } from 'mongodb-memory-server';
import {
  ALL_TABLES,
  SECONDARY_INDEXES,
  UNIQUE_INDEXES,
  ensureCollectionIndexes,
  ensureMongoIndexes,
  isEquivalentIndex,
} from './indexes.js';

let mongod;
let client;
let db;

const DESIRED_USERS_EMAIL = { key: { email: 1 }, name: 'users_email_unique', unique: true };

function indexesOnKey(indexes, key) {
  return indexes.filter((idx) =>
    Object.keys(idx.key).length === Object.keys(key).length &&
    Object.entries(key).every(([field, dir]) => idx.key[field] === dir)
  );
}

async function listIndexesSafe(col) {
  try {
    return await col.listIndexes().toArray();
  } catch (err) {
    if (err?.code === 26) return [];
    throw err;
  }
}

test.before(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
  client = new MongoClient(mongod.getUri());
  await client.connect();
  db = client.db('studlyf_index_test');
});

test.after(async () => {
  await client?.close();
  await mongod?.stop();
});

test('reuses existing equivalent index email_1 instead of creating users_email_unique', async () => {
  const users = db.collection('users');
  await users.drop().catch(() => {});
  await users.createIndex({ email: 1 }, { name: 'email_1', unique: true });

  const first = await ensureCollectionIndexes(users, [DESIRED_USERS_EMAIL]);
  assert.deepEqual(first.created, []);
  assert.deepEqual(first.reusedWithDifferentName, [
    { collection: 'users', desired: 'users_email_unique', existing: 'email_1' },
  ]);

  let indexes = await users.listIndexes().toArray();
  assert.deepEqual(indexesOnKey(indexes, { email: 1 }).map((i) => i.name), ['email_1']);

  // Repeated initialization must be idempotent.
  const second = await ensureCollectionIndexes(users, [DESIRED_USERS_EMAIL]);
  assert.deepEqual(second.created, []);
  indexes = await users.listIndexes().toArray();
  assert.deepEqual(indexesOnKey(indexes, { email: 1 }).map((i) => i.name), ['email_1']);
});

test('full ensureMongoIndexes survives production email_1 conflict and is restart-safe', async () => {
  const users = db.collection('users');
  await db.dropDatabase();
  // Simulate the pre-existing Atlas index that caused:
  // MongoServerError: Index already exists with a different name: email_1
  await users.createIndex({ email: 1 }, { name: 'email_1', unique: true });

  const first = await ensureMongoIndexes(db);
  assert.ok(
    first.reusedWithDifferentName.some((r) =>
      r.collection === 'users' && r.desired === 'uniq_users_email' && r.existing === 'email_1'
    )
  );
  const afterFirst = await users.listIndexes().toArray();
  assert.deepEqual(indexesOnKey(afterFirst, { email: 1 }).map((i) => i.name), ['email_1']);
  assert.equal(afterFirst.find((i) => i.name === 'uniq_users_email'), undefined);

  // Uniqueness from the reused index is still enforced.
  await users.insertOne({ _id: 'usr-index-test-1', email: 'index-test@example.in' });
  await assert.rejects(
    () => users.insertOne({ _id: 'usr-index-test-2', email: 'index-test@example.in' }),
    (err) => err.code === 11000
  );

  const beforeSecond = await Promise.all(
    ALL_TABLES.map(async (table) => ({
      table,
      count: (await listIndexesSafe(db.collection(table))).length,
    }))
  );
  const second = await ensureMongoIndexes(db);
  assert.deepEqual(second.created, []);
  const afterSecond = await Promise.all(
    ALL_TABLES.map(async (table) => ({
      table,
      count: (await listIndexesSafe(db.collection(table))).length,
    }))
  );
  assert.deepEqual(afterSecond, beforeSecond);
});

test('clean database gets all desired indexes and second run creates no duplicates', async () => {
  await db.dropDatabase();
  const first = await ensureMongoIndexes(db);
  const expectedCount = ALL_TABLES.reduce(
    (sum, table) => sum + (UNIQUE_INDEXES[table]?.length || 0) + (SECONDARY_INDEXES[table]?.length || 0),
    0
  );
  assert.equal(first.created.length, expectedCount);
  assert.deepEqual(first.reusedWithDifferentName, []);

  const before = await Promise.all(
    ALL_TABLES.map(async (table) => ({
      table,
      names: (await listIndexesSafe(db.collection(table))).map((i) => i.name).sort(),
    }))
  );
  const second = await ensureMongoIndexes(db);
  assert.deepEqual(second.created, []);
  const after = await Promise.all(
    ALL_TABLES.map(async (table) => ({
      table,
      names: (await listIndexesSafe(db.collection(table))).map((i) => i.name).sort(),
    }))
  );
  assert.deepEqual(after, before);
});

test('incompatible options fail safely without dropping indexes or deleting data', async () => {
  const users = db.collection('users');
  await db.dropDatabase();
  await users.createIndex({ email: 1 }, { name: 'email_1' }); // non-unique
  await users.insertMany([
    { _id: 'usr-keep-1', email: 'shared@example.in' },
    { _id: 'usr-keep-2', email: 'shared@example.in' },
  ]);

  await assert.rejects(
    () => ensureCollectionIndexes(users, [DESIRED_USERS_EMAIL]),
    /MONGO_INDEX_CONFLICT/
  );

  const indexes = await users.listIndexes().toArray();
  assert.deepEqual(indexesOnKey(indexes, { email: 1 }).map((i) => i.name), ['email_1']);
  assert.equal(await users.countDocuments(), 2);
});

test('isEquivalentIndex compares keys and semantic options, ignoring name and metadata', () => {
  assert.equal(
    isEquivalentIndex(
      { key: { email: 1 }, name: 'uniq_users_email', unique: true },
      { name: 'email_1', key: { email: 1 }, unique: true, v: 2 }
    ),
    true
  );
  assert.equal(
    isEquivalentIndex(
      { key: { user_id: 1, stage_key: 1 }, name: 'a', unique: true },
      { key: { stage_key: 1, user_id: 1 }, name: 'b', unique: true }
    ),
    false
  );
  assert.equal(
    isEquivalentIndex(
      { key: { username: 1 }, name: 'a', unique: true, partialFilterExpression: { username: { $type: 'string' } } },
      { key: { username: 1 }, name: 'b', unique: true, partialFilterExpression: { username: { $type: 'string' } } }
    ),
    true
  );
  assert.equal(
    isEquivalentIndex(
      { key: { created_at: 1 }, name: 'a', expireAfterSeconds: 3600 },
      { key: { created_at: 1 }, name: 'b', expireAfterSeconds: 7200 }
    ),
    false
  );
  assert.equal(
    isEquivalentIndex(
      { key: { code: 1 }, name: 'a', sparse: true },
      { key: { code: 1 }, name: 'b' }
    ),
    false
  );
  assert.equal(
    isEquivalentIndex(
      { key: { email: 1 }, name: 'a' },
      { key: { email: 1 }, name: 'b', unique: true }
    ),
    false
  );
});
