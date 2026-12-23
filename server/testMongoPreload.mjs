import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { MemoryMongoDb } from './services/mongoMemoryStub.js';
import { setMongoConnectionOverride } from './services/mongoSchema.js';

const file = process.env.STUDLYF_TEST_MONGO_FILE;
if (file) {
  const snapshot = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  setMongoConnectionOverride(new MemoryMongoDb(snapshot, file));
}
void pathToFileURL;
