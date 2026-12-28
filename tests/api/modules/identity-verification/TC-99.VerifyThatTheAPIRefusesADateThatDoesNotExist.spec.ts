import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { expectError, loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { prepareVerification, type VerificationData } from '@/helpers/verification';

const verification = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;

// Only the check of a pull request sets this. The tests after a merge still run this case, and it
// fails there until the backend is fixed.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issues: a date that does not exist is answered with 500; ' +
    'the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register a customer whose ID card is read but not confirmed', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'ID_CARD_READ');
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-99 @REGRESSION Verify that the API refuses a date that does not exist', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  for (const dateOfBirth of ['1990-02-30', '1990-13-01']) {
    await test.step(`Confirm the ID card with ${dateOfBirth}: the error is for the date of birth`, async () => {
      const error = await expectError(await api.confirmIdCard({ dateOfBirth }), 422, 'VALIDATION');
      expect(Object.keys(error.fields ?? {})).toEqual(['dateOfBirth']);
    });
  }
});
