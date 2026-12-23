import fs from 'node:fs';
import http from 'node:http';
import { MemoryMongoDb } from './services/mongoMemoryStub.js';
import { setMongoConnectionOverride } from './services/mongoSchema.js';

/**
 * Test harness server process: boots the real Express app against a file-backed
 * Mongo-compatible stub (local CI) so persistence across process restarts can be
 * verified without requiring Atlas credentials in CI.
 */
const file = process.env.STUDLYF_TEST_MONGO_FILE;
if (!file) throw new Error('STUDLYF_TEST_MONGO_FILE is required');
const snapshot = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
setMongoConnectionOverride(new MemoryMongoDb(snapshot, file));

const { app } = await import('./index.js');
const port = Number(process.env.PORT || 0);
const server = http.createServer(app);
server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`READY:${server.address().port}\n`);
});
