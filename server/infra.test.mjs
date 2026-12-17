// Exercises MongoDB (in-memory MongoDB-compatible driver mode); no SQLite.
/**
 * Infrastructure tests for MongoDB configuration, storage abstraction and
 * Gemini secret handling. No real credentials or network calls are used.
 */
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
delete process.env.MONGODB_URI;
delete process.env.MONGODB_DB_NAME;
delete process.env.GEMINI_API_KEY;

const mongo = await import('./mongo.js');
const storage = await import('./storage.js');
const ai = await import('./services/aiService.js');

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

try {
  await check('MongoDB config is detected only when both variables exist', () => {
    assert.equal(mongo.isMongoConfigured(), false);
    process.env.MONGODB_URI = 'mongodb://example.invalid';
    assert.equal(mongo.isMongoConfigured(), false);
    process.env.MONGODB_DB_NAME = 'studlyf';
    assert.equal(mongo.isMongoConfigured(), true);
    delete process.env.MONGODB_URI;
    delete process.env.MONGODB_DB_NAME;
  });

  await check('production fails clearly without MongoDB configuration', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    assert.throws(() => mongo.requireMongoConfig(), /MONGODB_URI|MONGODB_DB_NAME/);
    process.env.NODE_ENV = previous;
  });

  await check('collection map covers all application domains including GridFS buckets and founder_stories', () => {
    assert.ok(mongo.MONGO_COLLECTIONS.length >= 42);
    for (const name of ['users', 'opportunities', 'map_markers', 'audit_logs', 'uploaded_documents', 'email_otps', 'founder_stories', 'studlyf_files.files', 'studlyf_files.chunks']) {
      assert.ok(mongo.MONGO_COLLECTIONS.includes(name), `${name} missing`);
    }
  });

  await check('storage rejects invalid type, size and traversal filenames', () => {
    assert.throws(() => storage.validateUpload({ mimetype: 'application/x-sh', size: 10, originalName: 'a.sh' }));
    assert.throws(() => storage.validateUpload({ mimetype: 'application/pdf', size: 11 * 1024 * 1024, originalName: 'a.pdf' }));
    assert.throws(() => storage.validateUpload({ mimetype: 'application/pdf', size: 10, originalName: '../../a.pdf' }));
  });

  await check('object keys are opaque and traversal-safe', () => {
    const key = storage.buildObjectKey({ ownerId: '../../usr-1', mimetype: 'application/pdf' });
    assert.match(key, /^uploads\/usr-1\/[0-9a-f-]+\.pdf$/);
    assert.ok(!key.includes('..'));
    assert.ok(!key.includes('/../'));
  });

  await check('MongoDB store round-trips a document (insertOne → findOne → deleteOne)', async () => {
    // Memory mode is test-only (NODE_ENV !== production) and needs no external DB.
    process.env.MONGODB_TEST_MODE = '1';
    process.env.MONGODB_DB_NAME = `studlyf-infra-test-${process.pid}`;
    const database = await mongo.connectMongo();
    assert.ok(database);
    assert.equal(mongo.isMongoTestMode(), true);
    assert.equal(await mongo.pingMongo(), true);

    const store = await import('./store.js');
    const id = store.newId('tst');
    await store.insertOne('audit_logs', {
      id,
      action: 'INFRA_TEST',
      created_at: store.now(),
    });
    const found = await store.findOne('audit_logs', { id });
    assert.ok(found);
    assert.equal(found.id, id);
    assert.equal(found.action, 'INFRA_TEST');
    const deleted = await store.deleteOne('audit_logs', { id });
    assert.equal(deleted.deletedCount, 1);
    assert.equal(await store.findOne('audit_logs', { id }), null);
  });

  await check('storage is GridFS-backed and production requires MongoDB configuration', () => {
    assert.equal(storage.storageConfig().provider, 'gridfs');
    assert.equal(storage.getStorageProvider(), 'gridfs');
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    assert.throws(() => storage.requireStorageConfig(), /MONGODB_URI|MONGODB_DB_NAME/);
    process.env.MONGODB_URI = 'mongodb://example.invalid';
    process.env.MONGODB_DB_NAME = 'studlyf';
    assert.equal(storage.requireStorageConfig().provider, 'gridfs');
    delete process.env.MONGODB_URI;
    delete process.env.MONGODB_DB_NAME;
    process.env.NODE_ENV = previous;
  });

  await check('Gemini reports unconfigured and never leaks a key', async () => {
    assert.equal(ai.getAiProviderStatus().configured, false);
    const err = await ai.executeStudylfAi({ user: { id: 'u', role: 'founder' }, taskType: 'chat', prompt: 'x' }).catch((e) => e);
    assert.ok(err instanceof ai.AiConfigurationError);
    assert.ok(!JSON.stringify(err.message).includes('API_KEY'));
    assert.ok(!JSON.stringify(err.message).includes('gemini'));
  });

  await check('magic-byte validation detects spoofed PDFs', () => {
    assert.equal(storage.hasMagicBytes(Buffer.from('%PDF-1.4'), 'application/pdf'), true);
    assert.equal(storage.hasMagicBytes(Buffer.from('NOT_A_PDF'), 'application/pdf'), false);
  });
} catch (err) {
  console.error(err);
} finally {
  console.log(results.join('\n'));
  await mongo.closeMongo();
  await storage.closeStorage();
  if (results.some((r) => r.startsWith('FAIL'))) process.exitCode = 1;
  else console.log(`\nAll ${results.length} infrastructure tests passed.`);
}
