import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { expectError, loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import type { VerificationData } from '@/helpers/verification';

const verification = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer without verification', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-94 @REGRESSION Verify that the API refuses steps in the wrong order', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Send the selfie before the ID card: refused', async () => {
    await expectError(await api.uploadSelfie(verification.selfie), 409, 'INVALID_TRANSITION');
  });

  await test.step('Send the personal details before the identity check: refused', async () => {
    await expectError(await api.saveProfile(verification.profile), 409, 'INVALID_TRANSITION');
  });

  await test.step('Send a document before the identity check: refused', async () => {
    const [{ type, file }] = verification.documents;
    await expectError(await api.uploadDocument(type, file), 409, 'INVALID_TRANSITION');
  });

  await test.step('Submit before the identity check: refused', async () => {
    await expectError(await api.submitVerification(), 409, 'INVALID_TRANSITION');
  });

  await test.step('Get the verification: the status is still PHONE_VERIFIED', async () => {
    expect((await (await api.getOnboarding()).json()).status).toBe('PHONE_VERIFIED');
  });
});
