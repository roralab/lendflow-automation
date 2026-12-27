import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-06.json');
const data = loadJsonData<TestData>('@/customer-web/tc-06.json');

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer, open the sign-in page', async ({ request, ui }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-06 @REGRESSION Verify that a wrong password is rejected', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;

  await test.step('Sign in with a wrong password', async () => {
    await Login.login(customer.phone, data.wrongPassword);
  });

  await test.step('The rejection is shown and the mobile number is kept', async () => {
    await expect(Login.formError).toHaveText('Mobile number or password is incorrect.');
    await expect(Login.phoneInput).toHaveValue(customer.phone);
    await expect(page).toHaveURL(/\/sign-in$/);
  });
});
