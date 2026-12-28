// Reads and changes the encrypted test data in shared-data-<dev|prod>. Every <name>.enc there has a
// readable form, <name>.secret.json, which is git-ignored and exists only while you edit it.
//
//   pnpm data:decrypt dev     every .enc -> .secret.json
//   pnpm data:encrypt dev     every .secret.json -> .enc, and removes the .secret.json
//
// To add a file, create <name>.secret.json and encrypt. The key is DATA_KEY in .env.<dev|prod>. To
// make a new one: openssl rand -base64 32
import { existsSync, globSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import dotenv from 'dotenv';
import { decrypt, encrypt } from '../helpers/encryption.ts';

const ENCRYPTED = '.enc';
const READABLE = '.secret.json';

function find(env: string, extension: string): string[] {
  const files = globSync(`shared-data-${env}/**/*${extension}`).sort();
  if (files.length === 0) throw new Error(`There is no ${extension} file in shared-data-${env}.`);
  return files;
}

function decryptAll(env: string, key: string | undefined): void {
  const files = find(env, ENCRYPTED).map((encrypted) => ({
    encrypted,
    readable: encrypted.slice(0, -ENCRYPTED.length) + READABLE,
  }));
  const open = files.find(({ readable }) => existsSync(readable));
  if (open) throw new Error(`${open.readable} exists already. Encrypt or remove it first.`);

  for (const { encrypted, readable } of files) {
    writeFileSync(readable, decrypt(readFileSync(encrypted, 'utf-8'), key), { mode: 0o600 });
    console.log(`Decrypted ${readable}`);
  }
  console.log(`Run "pnpm data:encrypt ${env}" when you are done.`);
}

function encryptAll(env: string, key: string | undefined): void {
  for (const readable of find(env, READABLE)) {
    const encrypted = readable.slice(0, -READABLE.length) + ENCRYPTED;
    const text = readFileSync(readable, 'utf-8');
    try {
      JSON.parse(text);
    } catch {
      // Without the original message, which can quote the file.
      throw new Error(`${readable} is not valid JSON. Nothing was changed in it.`);
    }
    // Encrypting gives a different result every time, so an unchanged file is left alone. With the
    // wrong key this fails, before it can replace data that the key cannot open.
    const unchanged =
      existsSync(encrypted) && decrypt(readFileSync(encrypted, 'utf-8'), key) === text;
    if (!unchanged) writeFileSync(encrypted, `${encrypt(text, key)}\n`);
    rmSync(readable);
    console.log(`${unchanged ? 'Unchanged' : 'Encrypted'} ${encrypted}`);
  }
}

const [action, env] = process.argv.slice(2);
if (!['encrypt', 'decrypt'].includes(action) || !['dev', 'prod'].includes(env)) {
  console.error('Usage: pnpm data:<encrypt|decrypt> <dev|prod>');
  process.exit(2);
}

try {
  const { DATA_KEY: key } = dotenv.parse(readFileSync(`.env.${env}`));
  if (action === 'encrypt') encryptAll(env, key);
  else decryptAll(env, key);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
