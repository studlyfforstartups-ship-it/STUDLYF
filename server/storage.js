import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';

/**
 * Storage abstraction. Railway/local filesystem is never treated as permanent
 * production storage. Metadata stays in the database; binaries stay here.
 *
 * Providers: 'local' (development only), 's3' (production, S3-compatible).
 * Credentials are read from server-side environment variables only.
 */

export const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
]);

const MAX_FILE_SIZE = 10 * 1024 * 1024;

let provider = null;
let s3 = null;
let bucket = '';
let localDir = '';

export function storageConfig() {
  return {
    provider: process.env.STORAGE_PROVIDER || 'local',
    bucket: process.env.STORAGE_BUCKET || '',
    region: process.env.STORAGE_REGION || '',
    endpoint: process.env.STORAGE_ENDPOINT || '',
    forcePathStyle: String(process.env.STORAGE_FORCE_PATH_STYLE || '').toLowerCase() === 'true',
  };
}

export function requireStorageConfig() {
  const cfg = storageConfig();
  if (process.env.NODE_ENV === 'production' && cfg.provider !== 's3') {
    throw new Error('Production requires STORAGE_PROVIDER=s3 and object-storage credentials. Startup aborted.');
  }
  if (cfg.provider === 's3' && !cfg.bucket) {
    throw new Error('STORAGE_BUCKET is required for s3 storage. Startup aborted.');
  }
  return cfg;
}

export function initStorage(localUploadDir) {
  const cfg = requireStorageConfig();
  provider = cfg.provider;
  localDir = path.resolve(localUploadDir || process.env.STUDLY_UPLOAD_DIR || path.resolve(process.cwd(), 'server/uploads'));
  fs.mkdirSync(localDir, { recursive: true });

  if (provider === 's3') {
    s3 = new S3Client({
      region: cfg.region || 'auto',
      ...(cfg.endpoint ? { endpoint: cfg.endpoint, forcePathStyle: cfg.forcePathStyle } : {}),
      ...(process.env.STORAGE_ACCESS_KEY_ID && process.env.STORAGE_SECRET_ACCESS_KEY
        ? {
            credentials: {
              accessKeyId: process.env.STORAGE_ACCESS_KEY_ID,
              secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY,
            },
          }
        : {}),
    });
    bucket = cfg.bucket;
  }
  return provider;
}

export function getStorageProvider() {
  return provider;
}

export function validateUpload({ mimetype, size, originalName }) {
  if (!mimetype || !ALLOWED_MIME.has(mimetype)) {
    const err = new Error('Unsupported file type.');
    err.status = 400;
    throw err;
  }
  if (size !== undefined && (!Number.isFinite(size) || size <= 0 || size > MAX_FILE_SIZE)) {
    const err = new Error('File is too large.');
    err.status = 400;
    throw err;
  }
  if (typeof originalName === 'string' && (originalName.includes('\\') || originalName.includes('/'))) {
    const err = new Error('Invalid filename.');
    err.status = 400;
    throw err;
  }
}

/** Creates an opaque, traversal-safe object key. Never derived from user filenames. */
export function buildObjectKey({ ownerId = 'system', mimetype = 'application/octet-stream' } = {}) {
  const extByMime = {
    'application/pdf': '.pdf',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/svg+xml': '.svg',
    'image/webp': '.webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'text/csv': '.csv',
  };
  const ext = extByMime[mimetype] || '';
  const safeOwner = String(ownerId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'system';
  return `uploads/${safeOwner}/${crypto.randomUUID()}${ext}`;
}

export function hasMagicBytes(buffer, mimetype) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) return false;
  if (mimetype === 'application/pdf') return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
  if (mimetype === 'image/png') return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  if (mimetype === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  return true;
}

function localPath(key) {
  const base = path.basename(key);
  const resolved = path.resolve(localDir, base);
  if (!resolved.startsWith(localDir + path.sep)) {
    const err = new Error('Invalid storage key.');
    err.status = 400;
    throw err;
  }
  return resolved;
}

export async function putObject({ key, body, mimetype }) {
  const buffer = Buffer.isBuffer(body) ? body : Buffer.from(body);
  if (provider === 's3') {
    await s3.send(new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: mimetype,
      ServerSideEncryption: 'AES256',
    }));
    return { key, size: buffer.length };
  }
  await fs.promises.writeFile(localPath(key), buffer);
  return { key, size: buffer.length };
}

export async function getObjectStream(key) {
  if (provider === 's3') {
    const result = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    return result.Body;
  }
  if (!fs.existsSync(localPath(key))) {
    const err = new Error('File not found.');
    err.status = 404;
    throw err;
  }
  return Readable.toWeb(fs.createReadStream(localPath(key)));
}

export async function objectExists(key) {
  if (provider === 's3') {
    try {
      await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return true;
    } catch {
      return false;
    }
  }
  return fs.existsSync(localPath(key));
}

export async function deleteObject(key) {
  if (provider === 's3') {
    await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return;
  }
  await fs.promises.unlink(localPath(key)).catch(() => {});
}

export async function closeStorage() {
  if (s3) s3.destroy();
}
