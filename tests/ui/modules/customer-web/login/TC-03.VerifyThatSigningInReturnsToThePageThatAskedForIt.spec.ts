import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-03.json');
const data = loadJsonData<TestData>('@/customer-web/tc-03.json');

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-03 @REGRESSION Verify that signing in returns to the page that asked for it', async ({ page, ui }) => {
  const { Login, Requests } = ui.CustomerWeb;

  await test.step('Open a protected page while signed out', async () => {
    await Login.navigate(data.protectedPath);
    await expect(page).toHaveURL(`/sign-in?returnTo=${encodeURIComponent(data.protectedPath)}`);
  });

  await test.step('Sign in', async () => {
    await Login.login(customer.phone, customer.password);
  });

  await test.step('The protected page opens', async () => {
    await expect(page).toHaveURL(data.protectedPath);
    await expect(Requests.signedInCustomer).toHaveAttribute('title', customer.phone);
  });
});
