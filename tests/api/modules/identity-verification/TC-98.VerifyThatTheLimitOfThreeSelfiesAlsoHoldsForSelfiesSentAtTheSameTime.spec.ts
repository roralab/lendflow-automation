import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { prepareVerification, type VerificationData } from '@/helpers/verification';

const verification = loadJsonData<VerificationData>('@/api/verification.json');
const WRONG_SELFIE = 'stranger-selfie.png';

let customer: CustomerAccount;

// Only the check of a pull request sets this. The tests after a merge still run this case, and it
// fails there until the backend is fixed.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issues: selfies sent at the same time are not counted against the limit; ' +
    'the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register a customer whose ID card is confirmed', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'ID_CARD_CONFIRMED');
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-98 @REGRESSION Verify that the limit of three selfies also holds for selfies sent at the same time', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Send six wrong selfies at the same time: at most two are refused, the rest is locked', async () => {
    const responses = await Promise.all(
      Array.from({ length: 6 }, () => api.uploadSelfie(WRONG_SELFIE)),
    );
    const statuses = responses.map((response) => response.status());
    expect(statuses.filter((status) => status === 422).length).toBeLessThanOrEqual(2);
    expect(statuses.filter((status) => status !== 422 && status !== 423)).toEqual([]);
  });

  await test.step('Get the verification: it is locked and no attempt is left', async () => {
    const onboarding = await (await api.getOnboarding()).json();
    expect(onboarding.status).toBe('EKYC_LOCKED');
    expect(onboarding.ekyc.faceAttemptsLeftToday).toBe(0);
  });
});
