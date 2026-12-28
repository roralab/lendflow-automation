import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { randomCustomer } from '@/helpers/random-data';

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer, number not verified, open the sign-in page', async ({ request, ui }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer, { verified: false });
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-02 @REGRESSION Verify that a customer with an unverified mobile number can sign in', async ({ page, ui }) => {
  const { Login, Requests } = ui.CustomerWeb;

  await test.step('Sign in with an account whose mobile number is not verified', async () => {
    await Login.login(customer.phone, customer.password);
  });

  await test.step('The Requests page opens for that customer', async () => {
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.signedInCustomer).toHaveAttribute('title', customer.phone);
  });
});
