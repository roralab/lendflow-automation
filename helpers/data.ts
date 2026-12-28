import fs from 'node:fs';
import path from 'node:path';
import { decrypt } from '@/helpers/encryption';

export function getDataType(filePath: string): Record<string, unknown> {
  const env = process.env.ENV;

  if (!env || !['dev', 'prod'].includes(env)) {
    throw new Error('ENV must be dev or prod.');
  }

  if (!filePath.startsWith('@/')) {
    throw new Error('Path must start with @/.');
  }

  const relativePath = filePath.replace(/^@\//, '');
  const dataDirectory = path.resolve(`shared-data-${env}`);
  const absolutePath = path.resolve(dataDirectory, relativePath);

  if (!absolutePath.startsWith(`${dataDirectory}${path.sep}`)) {
    throw new Error('Invalid data path.');
  }

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Data file not found: ${absolutePath}`);
  }

  return JSON.parse(fs.readFileSync(absolutePath, 'utf-8'));
}

export function loadJsonData<T>(filePath: string): T {
  const env = process.env.ENV;

  if (!env || !['dev', 'prod'].includes(env)) {
    throw new Error(
      'Invalid ENV. Please run: export ENV=dev or export ENV=prod',
    );
  }

  if (!filePath.startsWith('@/')) {
    throw new Error(
      `Invalid data path: ${filePath}. Expected format: @/customer-web/tc-01.json`,
    );
  }

  const relativePath = filePath.replace(/^@\//, '');

  const dataDirectory = path.resolve(`shared-data-${env}`);
  const absolutePath = path.resolve(dataDirectory, relativePath);

  // Prevent accessing files outside the selected data directory.
  if (
    absolutePath !== dataDirectory &&
    !absolutePath.startsWith(`${dataDirectory}${path.sep}`)
  ) {
    throw new Error(`Invalid data path: ${filePath}`);
  }

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Test data file not found: ${absolutePath}`);
  }

  try {
    const rawData = fs.readFileSync(absolutePath, 'utf-8');
    return JSON.parse(rawData) as T;
  } catch (error) {
    throw new Error(
      `Failed to load test data: ${absolutePath}\n${String(error)}`,
      { cause: error },
    );
  }
}

/**
 * Reads an encrypted data file, such as @/banker-web/accounts.enc, and decrypts it in memory with
 * DATA_KEY. Call this in the setup of a test, so that only that test needs the key.
 */
export function loadEncryptedData<T>(filePath: string): T {
  if (!filePath.startsWith('@/')) {
    throw new Error(`Invalid data path: ${filePath}. Expected format: @/banker-web/accounts.enc`);
  }
  // A backend built from source gets data of its own, see scripts/test-from-source.sh.
  const directory = process.env.ENCRYPTED_DATA_DIR || `shared-data-${process.env.ENV}`;
  const encrypted = fs.readFileSync(path.resolve(directory, filePath.slice(2)), 'utf-8');
  return JSON.parse(decrypt(encrypted, process.env.DATA_KEY)) as T;
}
