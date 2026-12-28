import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;

function toKey(key: string | undefined): Buffer {
  if (!key) throw new Error('DATA_KEY is not set');
  const bytes = Buffer.from(key, 'base64');
  if (bytes.length !== 32) throw new Error('DATA_KEY must be 32 bytes in base64.');
  return bytes;
}

export function encrypt(text: string, key: string | undefined): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, toKey(key), iv, { authTagLength: TAG_BYTES });
  const encrypted = Buffer.concat([cipher.update(text, 'utf-8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

/** Fails with a wrong key or a changed file. It never returns wrong data. */
export function decrypt(encrypted: string, key: string | undefined): string {
  const bytes = Buffer.from(encrypted, 'base64');
  const decipher = createDecipheriv(ALGORITHM, toKey(key), bytes.subarray(0, IV_BYTES), {
    authTagLength: TAG_BYTES,
  });
  try {
    decipher.setAuthTag(bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([
      decipher.update(bytes.subarray(IV_BYTES + TAG_BYTES)),
      decipher.final(),
    ]).toString('utf-8');
  } catch {
    throw new Error('Could not decrypt: DATA_KEY is not the key of this file, or the file is damaged.');
  }
}
