import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { randomCustomer } from '@/helpers/random-data';

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer without verification, open the sign-in page', async ({ request, ui }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await ui.CustomerWeb.Login.open();
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-19 @REGRESSION Verify that the overview page also asks the customer to verify', async ({ page, ui }) => {
  const { Login, Requests, Menu, Overview, Identity } = ui.CustomerWeb;

  await test.step('Login to the system: the "Your requests" page opens', async () => {
    await Login.login(customer.phone, customer.password);
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.title).toHaveText('Your requests');
  });

  await test.step('Click "Overview" in the menu: the "Account setup" box asks to verify', async () => {
    await Menu.openOverview();
    await expect(Overview.accountSetup).toContainText('Account setup');
    await expect(Overview.accountSetupStatus).toHaveText('Identity check needed');
    await expect(Overview.accountSetup).toContainText('Verify your identity to unlock loans.');
  });

  await test.step('Click "Continue account setup": the verification opens at step 1', async () => {
    await Overview.continueAccountSetup();
    await expect(Identity.title).toHaveText('Verify your identity');
    await expect(Identity.currentStep).toContainText('Identity');
  });
});
