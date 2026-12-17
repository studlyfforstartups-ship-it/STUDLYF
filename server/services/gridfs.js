import { Readable } from 'node:stream';
import { GridFSBucket, ObjectId } from 'mongodb';
import { getMongoDb, isMongoTestMode } from '../mongo.js';
import { newId, now } from '../store.js';

export const BUCKET_NAME = 'studlyf_files';

const memoryFiles = new Map();
let bucket = null;

function notFound() {
  const err = new Error('GridFS file not found.');
  err.code = 'FILE_NOT_FOUND';
  err.status = 404;
  return err;
}

function getBucket() {
  if (!bucket) bucket = new GridFSBucket(getMongoDb(), { bucketName: BUCKET_NAME });
  return bucket;
}

export function resetGridFs() {
  bucket = null;
  memoryFiles.clear();
}

export async function writeFile({ filename, contentType, metadata = {}, buffer }) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (isMongoTestMode()) {
    const id = newId('gfs');
    memoryFiles.set(id, {
      id,
      filename,
      contentType,
      metadata: { ...metadata },
      buffer: Buffer.from(bytes),
      created_at: now(),
    });
    return id;
  }
  const stream = getBucket().openUploadStream(filename, { contentType, metadata });
  const id = String(stream.id);
  await new Promise((resolve, reject) => {
    stream.once('error', reject);
    stream.once('finish', resolve);
    stream.end(bytes);
  });
  return id;
}

function testFile(id) {
  const file = memoryFiles.get(String(id));
  if (!file) throw notFound();
  return file;
}

export async function openDownloadStream(id) {
  if (!id) throw notFound();
  if (isMongoTestMode()) {
    const file = testFile(id);
    return Readable.from([Buffer.from(file.buffer)]);
  }
  if (!ObjectId.isValid(String(id))) throw notFound();
  try {
    return getBucket().openDownloadStream(new ObjectId(String(id)));
  } catch {
    throw notFound();
  }
}

export async function fileExists(id) {
  if (!id) return false;
  if (isMongoTestMode()) return memoryFiles.has(String(id));
  if (!ObjectId.isValid(String(id))) return false;
  const rows = await getBucket().find({ _id: new ObjectId(String(id)) }, { limit: 1 }).toArray();
  return rows.length > 0;
}

export async function getFileInfo(id) {
  if (!id) return null;
  if (isMongoTestMode()) return memoryFiles.get(String(id)) || null;
  if (!ObjectId.isValid(String(id))) return null;
  const rows = await getBucket().find({ _id: new ObjectId(String(id)) }, { limit: 1 }).toArray();
  return rows[0] || null;
}

export async function deleteFile(id) {
  if (!id) return;
  if (isMongoTestMode()) {
    memoryFiles.delete(String(id));
    return;
  }
  if (!ObjectId.isValid(String(id))) return;
  if (!(await fileExists(id))) return;
  await getBucket().delete(new ObjectId(String(id)));
}
