import { test, expect } from '@playwright/test';
import {
  createCustomer,
  deleteCustomer,
  requireStatus,
  type CustomerAccount,
} from '@/helpers/customer-account';
import { CustomerApi, expectError, loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { loadStaffAccounts } from '@/helpers/staff-accounts';
import {
  decideOnVerification,
  prepareVerification,
  signInAsOfficer,
  waitForPendingCase,
  waitForStatus,
  type VerificationData,
} from '@/helpers/verification';

type TestData = typeof import('@/shared-data-dev/api/tc-104.json');
const data = loadJsonData<TestData>('@/api/tc-104.json');
const verification = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;
let officerToken: string;
let caseId: string;

// Only the check of a pull request sets this. The tests after a merge still run this case.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issue: the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: a customer who answered two requests of the bank for documents', async ({ request }) => {
  test.slow(); // The setup goes back and forth between the customer and the bank twice.
  // First, so that nothing is left behind when the officer cannot sign in.
  officerToken = await signInAsOfficer(request, loadStaffAccounts().kycOfficer);
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'SUBMITTED');
  caseId = await waitForPendingCase(request, customer, officerToken);

  const api = new CustomerApi(request, customer.accessToken);
  const [docType] = data.infoRequest.docTypes;
  for (const round of [1, 2]) {
    const asked = await decideOnVerification(request, caseId, officerToken, data.infoRequest);
    await requireStatus(asked, 200, `ask for documents, round ${round}`);
    await waitForStatus(request, customer, 'INFO_REQUESTED');
    await requireStatus(await api.uploadDocument(docType, data.payslip), 201, 'upload the payslip');
    await requireStatus(await api.resubmitVerification(), 200, `answer the bank, round ${round}`);
    await waitForPendingCase(request, customer, officerToken);
  }
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-104 @REGRESSION Verify that the bank can ask for more documents at most twice', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Ask for documents a third time as the KYC officer: refused', async () => {
    const response = await decideOnVerification(request, caseId, officerToken, data.infoRequest);
    await expectError(response, 409, 'INFO_REQUEST_LIMIT');
    // The customer is not asked again.
    expect((await (await api.getOnboarding()).json()).status).toBe('UNDER_REVIEW');
  });
});
