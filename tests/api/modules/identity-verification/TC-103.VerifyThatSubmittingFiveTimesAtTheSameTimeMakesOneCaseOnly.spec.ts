import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { loadStaffAccounts } from '@/helpers/staff-accounts';
import {
  pendingCaseIds,
  prepareVerification,
  signInAsOfficer,
  waitForPendingCase,
  type VerificationData,
} from '@/helpers/verification';

const verification = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;
let officerToken: string;

// Only the check of a pull request sets this. The tests after a merge still run this case, and it
// fails there until the backend is fixed.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issues: two submits at the same time can both be accepted; ' +
    'the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: sign in a KYC officer, register a customer who is ready to submit', async ({ request }) => {
  // First, so that nothing is left behind when the officer cannot sign in.
  officerToken = await signInAsOfficer(request, loadStaffAccounts().kycOfficer);
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'DOCUMENTS_UPLOADED');
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-103 @REGRESSION Verify that submitting five times at the same time makes one case only', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Submit five times at the same time: one is accepted, the others are refused', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => api.submitVerification()));
    const statuses = responses.map((response) => response.status());
    expect(statuses.sort()).toEqual([200, 409, 409, 409, 409]);
  });

  await test.step('Look for the customer as a KYC officer: there is one case', async () => {
    await waitForPendingCase(request, customer, officerToken);
    expect(await pendingCaseIds(request, customer, officerToken)).toHaveLength(1);
  });
});
