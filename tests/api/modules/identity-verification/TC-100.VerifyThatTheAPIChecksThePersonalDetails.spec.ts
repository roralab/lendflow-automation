import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { expectError, loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { prepareVerification, type VerificationData } from '@/helpers/verification';

const verification = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;

// Only the check of a pull request sets this. The tests after a merge still run this case.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issue: the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register a customer who passed the identity check', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'IDENTITY_PASSED');
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-100 @REGRESSION Verify that the API checks the personal details', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Send nothing: the errors are for the three required fields', async () => {
    const error = await expectError(await api.saveProfile({}), 422, 'VALIDATION');
    expect(Object.keys(error.fields ?? {}).sort()).toEqual(['employmentType', 'monthlyIncome', 'occupation']);
  });

  const invalid = { monthlyIncome: -1, employmentType: 'STUDENT', existingMonthlyDebt: -1 };
  for (const [field, value] of Object.entries(invalid)) {
    await test.step(`Send ${field} ${value}: the error is for that field`, async () => {
      const response = await api.saveProfile({ ...verification.profile, [field]: value });
      const error = await expectError(response, 422, 'VALIDATION');
      expect(Object.keys(error.fields ?? {})).toEqual([field]);
    });
  }
});
