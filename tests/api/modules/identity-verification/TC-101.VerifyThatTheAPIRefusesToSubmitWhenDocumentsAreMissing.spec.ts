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

test.beforeEach('Setup: register a customer who saved the personal details', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'DETAILS_SAVED');
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-101 @REGRESSION Verify that the API refuses to submit when documents are missing', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Submit without documents: the answer lists the missing ones', async () => {
    const error = await expectError(await api.submitVerification(), 422, 'DOCS_MISSING');
    const required = verification.documents.map(({ type }) => type);
    expect([...(error.details?.missing as string[])].sort()).toEqual(required.sort());
  });
});
