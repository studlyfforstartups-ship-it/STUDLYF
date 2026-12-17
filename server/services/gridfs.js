import { Readable } from 'node:stream';
import { GridFSBucket, ObjectId } from 'mongodb';
import { getMongoDb, isMongoTestMode } from '../mongo.js';
import { newId, now } from '../store.js';

/**
 * STUDLYF GridFS storage service.
 *
 * Production always writes through the official MongoDB driver's
 * GridFSBucket, reusing the single shared Atlas connection from mongo.js.
 *
 * Tests run with the in-memory MongoDB-compatible store. GridFS itself is a
 * driver construct, so test mode implements the SAME storage contract with
 * the same `studlyf_files.files` / `studlyf_files.chunks` collection split:
 * uploads are split into ordered chunks and downloads are reassembled from
 * those chunks, so tests exercise real chunked-storage behaviour (not a
 * single-buffer stub) through the identical storage abstraction.
 */

export const BUCKET_NAME = 'studlyf_files';
export const FILES_COLLECTION = `${BUCKET_NAME}.files`;
export const CHUNKS_COLLECTION = `${BUCKET_NAME}.chunks`;

// Small chunk size on purpose: test files are tiny, and a small chunk size
// forces multi-chunk upload/download paths to be exercised.
const TEST_CHUNK_SIZE_BYTES = 4 * 1024;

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

function filesCollection() {
  return getMongoDb().collection(FILES_COLLECTION);
}

function chunksCollection() {
  return getMongoDb().collection(CHUNKS_COLLECTION);
}

export function resetGridFs() {
  bucket = null;
}

export async function writeFile({ filename, contentType, metadata = {}, buffer }) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);

  if (isMongoTestMode()) {
    const id = newId('gfs');
    const doc = {
      _id: id,
      filename,
      contentType,
      metadata: { ...metadata },
      length: bytes.length,
      chunkSize: TEST_CHUNK_SIZE_BYTES,
      uploadDate: now(),
    };
    await filesCollection().insertOne(doc);
    for (let offset = 0, n = 0; offset < bytes.length; offset += TEST_CHUNK_SIZE_BYTES, n += 1) {
      await chunksCollection().insertOne({
        files_id: id,
        n,
        // Buffers cannot survive the in-memory store's clone step; keep the
        // payload transport-safe while preserving exact bytes.
        data_b64: bytes.subarray(offset, offset + TEST_CHUNK_SIZE_BYTES).toString('base64'),
      });
    }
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

async function readFileDoc(id) {
  return filesCollection().findOne({ _id: String(id) });
}

export async function openDownloadStream(id, { start, end } = {}) {
  if (!id) throw notFound();
  if (isMongoTestMode()) {
    const file = await readFileDoc(id);
    if (!file) throw notFound();
    const chunkRows = await chunksCollection().find({ files_id: file._id }).toArray();
    const bytes = Buffer.concat(
      chunkRows
        .sort((a, b) => a.n - b.n)
        .map((row) => Buffer.from(row.data_b64 || '', 'base64'))
    );
    if (bytes.length !== file.length) throw notFound();
    const from = Math.max(0, Number(start) || 0);
    const to = Math.min(bytes.length, (Number(end) || bytes.length - 1) + 1);
    return Readable.from([bytes.subarray(from, to)]);
  }
  if (!ObjectId.isValid(String(id))) throw notFound();
  try {
    const streamOptions = {};
    if (Number.isFinite(Number(start))) streamOptions.start = Number(start);
    if (Number.isFinite(Number(end))) streamOptions.end = Number(end);
    return getBucket().openDownloadStream(new ObjectId(String(id)), streamOptions);
  } catch {
    throw notFound();
  }
}

export async function fileExists(id) {
  if (!id) return false;
  if (isMongoTestMode()) return Boolean(await readFileDoc(id));
  if (!ObjectId.isValid(String(id))) return false;
  const rows = await getBucket().find({ _id: new ObjectId(String(id)) }, { limit: 1 }).toArray();
  return rows.length > 0;
}

export async function getFileInfo(id) {
  if (!id) return null;
  if (isMongoTestMode()) {
    const file = await readFileDoc(id);
    if (!file) return null;
    return { ...file, _id: file._id };
  }
  if (!ObjectId.isValid(String(id))) return null;
  const rows = await getBucket().find({ _id: new ObjectId(String(id)) }, { limit: 1 }).toArray();
  return rows[0] || null;
}

export async function deleteFile(id) {
  if (!id) return;
  if (isMongoTestMode()) {
    const file = await readFileDoc(id);
    if (!file) return;
    await chunksCollection().deleteMany({ files_id: file._id });
    await filesCollection().deleteOne({ _id: file._id });
    return;
  }
  if (!ObjectId.isValid(String(id))) return;
  if (!(await fileExists(id))) return;
  await getBucket().delete(new ObjectId(String(id)));
}

/** Number of stored GridFS chunks for a file — used by tests to prove chunking. */
export async function countChunks(id) {
  if (!id) return 0;
  if (isMongoTestMode()) return chunksCollection().countDocuments({ files_id: String(id) });
  if (!ObjectId.isValid(String(id))) return 0;
  const rows = await getBucket().find({ _id: new ObjectId(String(id)) }, { limit: 1 }).toArray();
  return rows[0]?.chunks ?? 0;
}
