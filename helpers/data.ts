import fs from 'node:fs';
import path from 'node:path';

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
