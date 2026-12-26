import { GridFSBucket, MongoClient, ObjectId } from 'mongodb';

/**
 * GridFS storage for Founder Story media.
 *
 * MONGODB_URI / MONGODB_DB_NAME are the same server-side configuration used by
 * the production database. When they are absent (local development/tests) the
 * existing document-store/disk fallback in server/index.js is used instead.
 */
const BUCKET_NAME = (process.env.MONGODB_GRIDFS_BUCKET || 'studlyf_files').trim();
const DB_NAME = (process.env.MONGODB_DB_NAME || 'studlyf').trim();

let clientPromise = null;

function mongoUri() {
  return (process.env.MONGODB_URI || '').trim();
}

export function isGridFsConfigured() {
  const uri = mongoUri();
  // Ignore the placeholder value shipped in .env.example.
  return Boolean(uri && !uri.includes('<'));
}

async function getBucket() {
  if (!isGridFsConfigured()) {
    const err = new Error('MongoDB GridFS is not configured (missing MONGODB_URI).');
    err.code = 'GRIDFS_NOT_CONFIGURED';
    throw err;
  }
  if (!clientPromise) {
    clientPromise = MongoClient.connect(mongoUri(), {
      maxPoolSize: Number(process.env.MONGODB_POOL_MAX) || 10,
      serverSelectionTimeoutMS: Number(process.env.MONGODB_TIMEOUT_MS) || 10000,
    }).catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  const client = await clientPromise;
  return new GridFSBucket(client.db(DB_NAME), { bucketName: BUCKET_NAME });
}

function toObjectId(fileId) {
  if (!ObjectId.isValid(fileId) || String(new ObjectId(fileId)) !== String(fileId)) {
    const err = new Error('Invalid GridFS file id.');
    err.code = 'INVALID_GRIDFS_ID';
    throw err;
  }
  return new ObjectId(fileId);
}

export async function uploadFounderMedia({ buffer, filename, contentType, metadata = {} }) {
  const bucket = await getBucket();
  const uploadStream = bucket.openUploadStream(filename, {
    contentType,
    metadata: { ...metadata, uploadedVia: 'admin_founder_stories' },
  });

  await new Promise((resolve, reject) => {
    uploadStream.once('error', reject);
    uploadStream.once('finish', resolve);
    uploadStream.end(buffer);
  });

  return String(uploadStream.id);
}

export async function getFounderMediaMeta(fileId) {
  const bucket = await getBucket();
  const file = await bucket.find({ _id: toObjectId(fileId) }).next();
  if (!file) return null;
  return {
    filename: file.filename,
    contentType: file.contentType,
    length: file.length,
    metadata: file.metadata || {},
  };
}

export async function openFounderMediaStream(fileId, { start, end } = {}) {
  const bucket = await getBucket();
  const options = {};
  if (Number.isFinite(start)) options.start = start;
  // GridFSBucket.openDownloadStream treats `end` as exclusive; HTTP Range is inclusive.
  if (Number.isFinite(end)) options.end = end + 1;
  return bucket.openDownloadStream(toObjectId(fileId), options);
}

export async function deleteFounderMedia(fileId) {
  const bucket = await getBucket();
  try {
    await bucket.delete(toObjectId(fileId));
  } catch (err) {
    // Idempotent delete: a missing GridFS file is not an error for CMS cleanup.
    if (err?.code !== 'INVALID_GRIDFS_ID' && err?.codeName !== 'NamespaceNotFound') {
      const file = await bucket.find({ _id: toObjectId(fileId) }).next();
      if (file) throw err;
    }
  }
}

export const uploadDocumentMedia = uploadFounderMedia;
export const getDocumentMediaMeta = getFounderMediaMeta;
export const openDocumentMediaStream = openFounderMediaStream;
export const deleteDocumentMedia = deleteFounderMedia;
