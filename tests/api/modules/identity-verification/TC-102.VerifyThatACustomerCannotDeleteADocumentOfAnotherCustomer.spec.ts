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
import { prepareVerification, type VerificationData } from '@/helpers/verification';

const verification = loadJsonData<VerificationData>('@/api/verification.json');

let customer: CustomerAccount;
let otherCustomer: CustomerAccount;
let documentId: string;

// Only the check of a pull request sets this. The tests after a merge still run this case.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issue: the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register two customers, the second with a document', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await prepareVerification(request, customer, verification, 'DETAILS_SAVED');

  const newOtherCustomer = randomCustomer();
  otherCustomer = await createCustomer(request, newOtherCustomer);
  await prepareVerification(request, otherCustomer, verification, 'DETAILS_SAVED');
  const [{ type, file }] = verification.documents;
  const uploaded = await new CustomerApi(request, otherCustomer.accessToken).uploadDocument(type, file);
  await requireStatus(uploaded, 201, `upload ${file}`);
  documentId = (await uploaded.json()).id;
});

test.afterEach('Teardown: delete both customers if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
  await deleteCustomer(request, otherCustomer, { mayBeKept: true });
});

test('@TC-102 @REGRESSION Verify that a customer cannot delete a document of another customer', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Delete the document of the other customer: not found, and it is still there', async () => {
    await expectError(await api.deleteDocument(documentId), 404, 'NOT_FOUND');

    const { documents } = await (
      await new CustomerApi(request, otherCustomer.accessToken).getOnboarding()
    ).json();
    expect(documents.map(({ id }: { id: string }) => id)).toEqual([documentId]);
  });
});
