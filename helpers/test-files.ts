import fs from 'node:fs';
import path from 'node:path';

/** The path of a file in test-files/, for an upload. The people on these ID cards are made up. */
export function testFile(name: string): string {
  const filePath = path.resolve('test-files', name);
  if (!fs.existsSync(filePath)) throw new Error(`Test file not found: ${filePath}`);
  return filePath;
}
