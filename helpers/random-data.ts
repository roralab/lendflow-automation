import { randomInt, randomUUID } from 'node:crypto';

export type NewCustomer = {
  phone: string;
  email: string;
  password: string;
};

// Test customers get numbers from this range only, so they are easy to recognise in the database.
const TEST_PHONE_PREFIX = '0599';

/** Data for a customer who is not registered yet. */
export function randomCustomer(): NewCustomer {
  const phone = TEST_PHONE_PREFIX + String(randomInt(1_000_000)).padStart(6, '0');
  return {
    phone,
    email: `auto.${phone}@example.test`,
    password: `Aa1${randomUUID().slice(0, 13)}`,
  };
}
