import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { expectError, loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { prepareVerification, type VerificationData } from '@/helpers/verification';

const verification = loadJsonData<VerificationData>('@/api/verification.json');
const WRONG_SELFIE = 'stranger-selfie.png';

let customer: CustomerAccount;

// Only the check of a pull request sets this. The tests after a merge still run this case.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issue: the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register a customer whose ID card is confirmed', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'ID_CARD_CONFIRMED');
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-97 @REGRESSION Verify that the API locks the identity check after three wrong selfies', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Send a selfie of another person: refused', async () => {
    await expectError(await api.uploadSelfie(WRONG_SELFIE), 422, 'FACE_MISMATCH');
  });

  await test.step('Send it again: refused', async () => {
    await expectError(await api.uploadSelfie(WRONG_SELFIE), 422, 'FACE_MISMATCH');
  });

  await test.step('Send it a third time: the identity check is locked', async () => {
    await expectError(await api.uploadSelfie(WRONG_SELFIE), 423, 'EKYC_LOCKED');
  });

  await test.step('Send the right selfie: the identity check stays locked', async () => {
    await expectError(await api.uploadSelfie(verification.selfie), 423, 'EKYC_LOCKED');
    expect((await (await api.getOnboarding()).json()).status).toBe('EKYC_LOCKED');
  });
});
