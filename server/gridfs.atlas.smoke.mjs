import assert from 'node:assert/strict';

const usage = [
  'Opt-in REAL MongoDB Atlas GridFS smoke test.',
  'Set STUDLYF_ATLAS_SMOKE=1, MONGODB_URI, and STUDLYF_ATLAS_SMOKE_DB_NAME',
  '(a dedicated throwaway database, e.g. studlyf-gridfs-smoke).',
  'It never runs automatically and never writes to a production database.',
].join('\n');

if (process.env.STUDLYF_ATLAS_SMOKE !== '1') {
  console.log(`SKIPPED\n${usage}`);
} else {
  const uri = process.env.MONGODB_URI || '';
  const smokeDb = process.env.STUDLYF_ATLAS_SMOKE_DB_NAME || '';
  if (!uri || !smokeDb) {
    console.error(`Missing MONGODB_URI or STUDLYF_ATLAS_SMOKE_DB_NAME\n${usage}`);
    process.exit(1);
  }
  if (smokeDb === 'studlyf' || !/(smoke|test)/i.test(smokeDb)) {
    console.error('STUDLYF_ATLAS_SMOKE_DB_NAME must be a dedicated smoke/test database.');
    process.exit(1);
  }
  process.env.NODE_ENV = 'test';
  delete process.env.MONGODB_TEST_MODE;
  process.env.MONGODB_DB_NAME = smokeDb;

  const { connectMongo, closeMongo } = await import('./mongo.js');
  const storage = await import('./storage.js');
  const { fileExists, getFileInfo, deleteFile } = await import('./services/gridfs.js');
  const { insertOne, findOne, deleteOne, newId, now } = await import('./store.js');

  const checks = [];
  try {
    await connectMongo();
    storage.initStorage();
    const bytes = Buffer.from('%PDF-1.4\nSTUDLYF REAL ATLAS GRIDFS SMOKE');
    const result = await storage.putObject({
      key: 'uploads/smoke/smoke.pdf',
      body: bytes,
      mimetype: 'application/pdf',
      metadata: { smoke: true },
    });
    assert.ok(result.fileId);
    checks.push('PASS real Atlas GridFS upload');
    assert.equal(await fileExists(result.fileId), true);
    const info = await getFileInfo(result.fileId);
    assert.equal(info.filename, 'uploads/smoke/smoke.pdf');
    checks.push('PASS GridFS file exists with expected metadata');

    const metaId = newId('doc');
    await insertOne('uploaded_documents', {
      id: metaId,
      owner_user_id: 'smoke-user',
      original_name: 'smoke.pdf',
      gridfs_file_id: result.fileId,
      mime_type: 'application/pdf',
      size_bytes: bytes.length,
      category: 'general',
      created_at: now(),
      updated_at: now(),
    });
    assert.ok(await findOne('uploaded_documents', { id: metaId }));
    checks.push('PASS MongoDB metadata exists');

    const stream = await storage.getObjectStream(result.fileId);
    const chunks = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    assert.equal(Buffer.concat(chunks).toString(), bytes.toString());
    checks.push('PASS GridFS download matches uploaded bytes');

    await storage.deleteObject(result.fileId);
    assert.equal(await fileExists(result.fileId), false);
    checks.push('PASS GridFS deletion');
    await deleteOne('uploaded_documents', { id: metaId });
    assert.equal(await findOne('uploaded_documents', { id: metaId }), null);
    checks.push('PASS metadata cleanup');

    await deleteFile('000000000000000000000000');
    checks.push('PASS missing GridFS file handled safely');
  } finally {
    storage.closeStorage();
    await closeMongo();
  }
  console.log(checks.join('\n'));
  console.log(`\nReal Atlas GridFS smoke test passed against database ${smokeDb}.`);
}
