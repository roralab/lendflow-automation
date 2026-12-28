import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { NewCustomer } from '@/helpers/random-data';
import { SIGN_IN_API } from '@/helpers/requests';

export type CustomerAccount = NewCustomer & {
  accessToken: string;
};

export function authorization(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

export async function requireStatus(response: APIResponse, status: number, action: string): Promise<void> {
  if (response.status() !== status) {
    throw new Error(`Could not ${action}: HTTP ${response.status()} ${await response.text()}`);
  }
}

/** Registers the given customer through the API and, unless told otherwise, verifies their number. */
export async function createCustomer(
  request: APIRequestContext,
  newCustomer: NewCustomer,
  { verified = true }: { verified?: boolean } = {},
): Promise<CustomerAccount> {
  const { phone, email, password } = newCustomer;
  const registered = await request.post('/api/auth/register', {
    data: { phone, email, password, acceptTerms: true },
  });
  await requireStatus(registered, 201, 'register a test customer');

  // Signed in here, not at clean-up: by then a test may have locked the account.
  const signedIn = await request.post(SIGN_IN_API, { data: { phone, password } });
  await requireStatus(signedIn, 200, 'sign in the test customer');
  const account = { ...newCustomer, accessToken: (await signedIn.json()).accessToken as string };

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

/**
 * Deletes the customer. Does nothing without one, which is what a failed setup leaves behind.
 *
 * The bank keeps a customer who has started the identity check, and answers 409. A test that starts
 * it passes `mayBeKept`; its customer then stays in the database.
 */
export async function deleteCustomer(
  request: APIRequestContext,
  account: CustomerAccount | undefined,
  { mayBeKept = false }: { mayBeKept?: boolean } = {},
): Promise<void> {
  if (!account) return;
  const deleted = await request.delete('/api/me', {
    headers: authorization(account.accessToken),
    // The backend closes the connection after an error 500, so the next request can be cut off.
    maxRetries: 2,
  });
  if (mayBeKept && deleted.status() === 409) return;
  await requireStatus(deleted, 204, `delete the test customer ${account.phone}`);
}
