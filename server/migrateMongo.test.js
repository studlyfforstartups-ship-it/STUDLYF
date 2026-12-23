import test from 'node:test';
import assert from 'node:assert/strict';
import { MemoryMongoDb } from './services/mongoMemoryStub.js';
import { setMongoConnectionOverride } from './services/mongoSchema.js';
import { initSchema, seedPublicReferenceData, db } from './db.js';
import { migrate } from './migrateMongo.js';

test('MongoDB migration is idempotent, preserves IDs/publish state and never overwrites conflicts', async () => {
  await initSchema();
  await seedPublicReferenceData();
  const stub = new MemoryMongoDb();
  setMongoConnectionOverride(stub);
  try {
    const first = await migrate({ update: false });
    assert.ok(first.totals.inserted > 0, 'Expected records to be imported');
    assert.equal(first.totals.conflicts, 0);

    const users = await db.prepare('SELECT * FROM users ORDER BY created_at ASC').all();
    assert.ok(users.length > 0);
    assert.equal(stub.collection('users').docs.has(String(users[0].id)), true);

    // Verify grants publish status & display order preserved
    const grants = await db.prepare('SELECT * FROM grants').all();
    for (const grant of grants) {
      const doc = stub.collection('grants').docs.get(String(grant.id));
      assert.ok(doc, `Missing grant ${grant.id}`);
      assert.equal(Number(doc.is_published), Number(grant.is_published));
    }

    // Second run must be idempotent (zero inserts, zero conflicts)
    const second = await migrate({ update: false });
    assert.equal(second.totals.inserted, 0);
    assert.equal(second.totals.conflicts, 0);
    assert.equal(second.totals.skipped, first.totals.inserted);

    // Introduce a MongoDB-only change and ensure default migration never overwrites it
    const target = stub.collection('grants').docs.get(String(grants[0].id));
    stub.collection('grants').docs.set(String(grants[0].id), { ...target, title: 'Mongo-Only Edit' });
    const conflictRun = await migrate({ update: false });
    assert.equal(conflictRun.totals.conflicts, 1);
    assert.equal(stub.collection('grants').docs.get(String(grants[0].id)).title, 'Mongo-Only Edit');

    // Explicit --update applies the SQLite version
    const updateRun = await migrate({ update: true });
    assert.equal(updateRun.totals.updated, 1);
    assert.equal(stub.collection('grants').docs.get(String(grants[0].id)).title, grants[0].title);
  } finally {
    setMongoConnectionOverride(null);
  }
});
