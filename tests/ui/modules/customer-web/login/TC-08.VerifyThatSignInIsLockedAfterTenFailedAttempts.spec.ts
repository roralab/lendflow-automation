import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { SIGN_IN_API } from '@/helpers/requests';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-08.json');
const data = loadJsonData<TestData>('@/customer-web/tc-08.json');

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer, fail to sign in ten times, open the sign-in page', async ({ request, ui }) => {
  test.slow(); // Ten sign-ins in a row take most of the usual time limit on the deployed app.
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  for (let attempt = 0; attempt < data.allowedFailures; attempt++) {
    const response = await request.post(SIGN_IN_API, {
      data: { phone: customer.phone, password: data.wrongPassword },
    });
    expect(response.status()).toBe(401);
  }
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-08 @REGRESSION Verify that sign-in is locked after ten failed attempts', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;

  await test.step('Sign in with the right password', async () => {
    await Login.login(customer.phone, customer.password);
  });

  await test.step('Sign-in is refused until the minute has passed', async () => {
    await expect(Login.formError).toHaveText('Too many failed sign-ins. Wait a minute and try again.');
    await expect(page).toHaveURL(/\/sign-in$/);
  });
});
