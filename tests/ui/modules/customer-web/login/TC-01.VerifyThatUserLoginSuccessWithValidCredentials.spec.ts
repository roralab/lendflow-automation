import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { randomCustomer } from '@/helpers/random-data';

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer', async ({ request }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-01 @SMOKE Verify that user login success with valid credentials', async ({ page, ui }) => {
  const { Dashboard, Login, Requests } = ui.CustomerWeb;

  await test.step('Go to the sign-in page from the home page', async () => {
    await Login.goToCustomerWeb();
    await Dashboard.clickSignInButton();
    await expect(page).toHaveURL(/\/sign-in$/);
  });

  await test.step('Sign in with a valid mobile number and password', async () => {
    await Login.login(customer.phone, customer.password);
  });

  await test.step('The Requests page opens for that customer', async () => {
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.signedInCustomer).toHaveAttribute('title', customer.phone);
  });
});
