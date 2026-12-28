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

test('@TC-18 @REGRESSION Verify that a customer without verification sees one verification request after login', async ({ page, ui }) => {
  const { Login, Requests, Identity } = ui.CustomerWeb;

  await test.step('Login to the system: the "Your requests" page opens', async () => {
    await Login.login(customer.phone, customer.password);
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.title).toHaveText('Your requests');
  });

  await test.step('Look at the "In progress" group: it holds only the verification request', async () => {
    await expect(Requests.inProgress).toHaveCount(1);
    await expect(Requests.inProgress).toContainText('Identity verification');
    await expect(Requests.verificationStatus).toHaveText('Identity check needed');
    await expect(Requests.continueVerificationLink).toHaveText('Continue');
  });

  await test.step('Click "Continue": the verification opens at step 1 of 4', async () => {
    await Requests.continueVerification();
    await expect(Identity.title).toHaveText('Verify your identity');
    await expect(Identity.steps).toContainText(['Identity', 'Personal details', 'Documents', 'Review']);
    await expect(Identity.steps).toHaveCount(4);
    await expect(Identity.currentStep).toContainText('Identity');
  });
});
