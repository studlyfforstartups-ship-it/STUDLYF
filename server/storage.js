import crypto from 'node:crypto';
import { requireMongoConfig, isMongoConfigured } from './mongo.js';
import {
  BUCKET_NAME,
  writeFile,
  openDownloadStream,
  fileExists,
  deleteFile,
  resetGridFs,
} from './services/gridfs.js';

export const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/svg+xml',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'video/mp4',
  'video/webm',
]);

export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export function storageConfig() {
  return { provider: 'gridfs', bucketName: BUCKET_NAME };
}

export function requireStorageConfig() {
  if (process.env.NODE_ENV === 'production') requireMongoConfig();
  return storageConfig();
}

export function initStorage() {
  requireStorageConfig();
  return 'gridfs';
}

export function getStorageProvider() {
  return 'gridfs';
}

export function isStorageConfigured() {
  return isMongoConfigured();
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
  if (typeof originalName === 'string' && (originalName.length > 255 || /[\r\n\0]/.test(originalName))) {
    const err = new Error('Invalid filename.');
    err.status = 400;
    throw err;
  }
}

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
    'video/mp4': '.mp4',
    'video/webm': '.webm',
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
  if (mimetype === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimetype === 'image/svg+xml') {
    const head = buffer.subarray(0, Math.min(buffer.length, 256)).toString('utf8').trimStart();
    return head.startsWith('<svg') || head.startsWith('<?xml');
  }
  if (
    mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  }
  if (mimetype === 'text/csv') {
    // Plain text: reject NUL/high-binary leading bytes typical of spoofed binaries.
    return ![0x00, 0xff, 0xfe].includes(buffer[0]);
  }
  if (mimetype === 'video/mp4') {
    return buffer.length >= 8 && buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  if (mimetype === 'video/webm') {
    return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  }
  return true;
}

export async function putObject({ key, body, mimetype, metadata = {} }) {
  const bytes = Buffer.isBuffer(body) ? body : Buffer.from(body);
  const fileId = await writeFile({
    filename: key,
    contentType: mimetype,
    metadata: { ...metadata, original_key: key },
    buffer: bytes,
  });
  return { fileId, key, size: bytes.length };
}

export async function getObjectStream(fileId, options = {}) {
  return openDownloadStream(fileId, options);
}

export async function objectExists(fileId) {
  return fileExists(fileId);
}

export async function deleteObject(fileId) {
  await deleteFile(fileId);
}

export function closeStorage() {
  resetGridFs();
}
