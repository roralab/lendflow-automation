import { randomInt, randomUUID } from 'node:crypto';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { SIGN_IN_API } from '@/helpers/requests';

export type CustomerAccount = {
  phone: string;
  password: string;
  accessToken: string;
};

// Test customers get numbers from this range only, so they are easy to recognise in the database.
const TEST_PHONE_PREFIX = '0599';

async function requireStatus(response: APIResponse, status: number, action: string): Promise<void> {
  if (response.status() !== status) {
    throw new Error(`Could not ${action}: HTTP ${response.status()} ${await response.text()}`);
  }
}

/** Registers a new customer through the API and, unless told otherwise, verifies their number. */
export async function createCustomer(
  request: APIRequestContext,
  { verified = true }: { verified?: boolean } = {},
): Promise<CustomerAccount> {
  const phone = TEST_PHONE_PREFIX + String(randomInt(1_000_000)).padStart(6, '0');
  const password = `Aa1${randomUUID().slice(0, 13)}`;

  const registered = await request.post('/api/auth/register', {
    data: { phone, email: `auto.${phone}@example.test`, password, acceptTerms: true },
  });
  await requireStatus(registered, 201, 'register a test customer');

  // Signed in here, not at clean-up: by then a test may have locked the account.
  const signedIn = await request.post(SIGN_IN_API, { data: { phone, password } });
  await requireStatus(signedIn, 200, 'sign in the test customer');
  const account = { phone, password, accessToken: (await signedIn.json()).accessToken as string };

  if (verified) {
    try {
      await verifyPhone(request, await registered.json());
    } catch (error) {
      await deleteCustomer(request, account);
      throw error;
    }
  }
  return account;
}

async function verifyPhone(
  request: APIRequestContext,
  { challengeId, code }: { challengeId: string; code: string | null },
): Promise<void> {
  if (!code) {
    throw new Error('The API did not return the code. Run the backend with OTP_MODE=fixed.');
  }
  const verified = await request.post('/api/auth/otp/verify', { data: { challengeId, code } });
  await requireStatus(verified, 200, 'verify the test customer');
}

/** Deletes the customer. Does nothing without one, which is what a failed setup leaves behind. */
export async function deleteCustomer(
  request: APIRequestContext,
  account: CustomerAccount | undefined,
): Promise<void> {
  if (!account) return;
  const deleted = await request.delete('/api/me', {
    headers: { Authorization: `Bearer ${account.accessToken}` },
  });
  await requireStatus(deleted, 204, `delete the test customer ${account.phone}`);
}
