import { test, expect } from '@playwright/test';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { CustomerApi, expectError, loginToApi } from '@/helpers/customer-api';
import { randomCustomer } from '@/helpers/random-data';

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer without verification', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-92 @REGRESSION Verify that the verification API needs a login token', async ({ request }) => {
  const api = await test.step('Login to the API: the answer has a token', () => loginToApi(request, customer));

  await test.step('Get the verification with the token: the status is PHONE_VERIFIED', async () => {
    const response = await api.getOnboarding();
    expect(response.status()).toBe(200);
    expect((await response.json()).status).toBe('PHONE_VERIFIED');
  });

  await test.step('Get the verification without a token: refused with 401', async () => {
    await expectError(await request.get('/api/onboarding'), 401, 'UNAUTHORIZED');
  });

  await test.step('Get the verification with the token "abc": refused with 401', async () => {
    await expectError(await new CustomerApi(request, 'abc').getOnboarding(), 401, 'UNAUTHORIZED');
  });
});
