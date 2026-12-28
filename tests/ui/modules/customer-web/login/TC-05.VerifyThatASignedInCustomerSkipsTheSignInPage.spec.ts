import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { randomCustomer } from '@/helpers/random-data';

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

test('@TC-05 @REGRESSION Verify that a signed-in customer skips the sign-in page', async ({ page, ui }) => {
  const { Login, Requests } = ui.CustomerWeb;

  await test.step('Sign in', async () => {
    await Login.login(customer.phone, customer.password);
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.signedInCustomer).toHaveAttribute('title', customer.phone);
  });

  await test.step('Open the sign-in page again', async () => {
    await Login.open();
  });

  await test.step('The Requests page opens instead', async () => {
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.signedInCustomer).toHaveAttribute('title', customer.phone);
  });
});
