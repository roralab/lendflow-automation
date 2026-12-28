import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { randomCustomer } from '@/helpers/random-data';
import { recordRequests, SIGN_IN_API } from '@/helpers/requests';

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

test('@TC-16 @REGRESSION Verify that pressing sign in twice sends one request', async ({ page, ui }) => {
  const { Login, Requests } = ui.CustomerWeb;
  const signInRequests = recordRequests(page, SIGN_IN_API);

  await test.step('Press the sign-in button twice quickly', async () => {
    await Login.enterPhone(customer.phone);
    await Login.enterPassword(customer.password);
    await Login.submitTwiceQuickly();
  });

  await test.step('The customer is signed in by a single request', async () => {
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.signedInCustomer).toHaveAttribute('title', customer.phone);
    expect(signInRequests).toHaveLength(1);
  });
});
