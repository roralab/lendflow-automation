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

test('@TC-17 @REGRESSION Verify that Enter in the password field submits the form', async ({ page, ui }) => {
  const { Login, Requests } = ui.CustomerWeb;

  await test.step('Fill in the form and press Enter', async () => {
    await Login.enterPhone(customer.phone);
    await Login.enterPassword(customer.password);
    await Login.submitWithEnter();
  });

  await test.step('The Requests page opens for that customer', async () => {
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.signedInCustomer).toHaveAttribute('title', customer.phone);
  });
});
