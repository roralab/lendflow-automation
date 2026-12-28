import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { expectError, loginToApi } from '@/helpers/customer-api';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';

type TestData = typeof import('@/shared-data-dev/api/tc-93.json');
const data = loadJsonData<TestData>('@/api/tc-93.json');

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer without verification', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-93 @REGRESSION Verify that the loan API refuses a customer without verification', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Request a loan: refused with NOT_VERIFIED', async () => {
    const error = await expectError(await api.requestLoan(data.loan), 409, 'NOT_VERIFIED');
    expect(error.message).toBe(data.message);
  });

  await test.step('Get the loans: the list is empty', async () => {
    const response = await api.getLoans();
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual([]);
  });
});
