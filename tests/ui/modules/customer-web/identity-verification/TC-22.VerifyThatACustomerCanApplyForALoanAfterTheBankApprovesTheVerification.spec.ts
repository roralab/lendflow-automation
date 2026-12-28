import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { loadJsonData } from '@/helpers/data';
import { randomCustomer } from '@/helpers/random-data';
import { loadStaffAccounts } from '@/helpers/staff-accounts';
import { approveVerification, signInAsOfficer, submitVerification } from '@/helpers/verification';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-22.json');
const data = loadJsonData<TestData>('@/customer-web/tc-22.json');

let customer: CustomerAccount;

// Only the check of a pull request sets this. The tests after a merge still run this case.
test.skip(
  process.env.SKIP_KNOWN_ISSUES === 'true',
  'Known issue: the deployed backend answers 500 when an ID card is uploaded',
);

test.beforeEach('Setup: register a customer whose verification the bank approved, open the sign-in page', async ({ request, ui }) => {
  test.slow(); // The setup takes the customer through the whole verification.
  // First, so that nothing is left behind when the officer cannot sign in.
  const { kycOfficer } = loadStaffAccounts();
  console.log(`Signing in as KYC officer ${kycOfficer.username}...`);
  const officerToken = await signInAsOfficer(request, kycOfficer);
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer);
  await submitVerification(request, customer, data.verification);
  await approveVerification(request, customer, officerToken);
  await ui.CustomerWeb.Login.open();
});

test.afterEach('Teardown: delete the customer if the bank allows it', async ({ request }) => {
  await deleteCustomer(request, customer, { mayBeKept: true });
});

test('@TC-22 @REGRESSION Verify that a customer can apply for a loan after the bank approves the verification', async ({ page, ui }) => {
  const { Login, Requests, Menu, Notifications, Apply } = ui.CustomerWeb;

  await test.step('Login to the system: the "Your requests" page opens', async () => {
    await Login.login(customer.phone, customer.password);
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.title).toHaveText('Your requests');
  });

  await test.step('Look at the page: the verification request is gone and a loan can be applied for', async () => {
    await expect(Requests.applyLink).toHaveText('Apply for a loan');
    await expect(Requests.verification).toBeHidden();
  });

  await test.step('Open "Notifications" in the menu: the bank says that the account is verified', async () => {
    await Menu.openNotifications();
    await expect(Notifications.list).toContainText('Your account is verified');
  });

  await test.step('Go back to "Requests" and click "Apply for a loan": the form opens without the verify message', async () => {
    await Menu.openRequests();
    await Requests.applyForALoan();
    await expect(Apply.title).toHaveText('Apply for a loan');
    await expect(Apply.form).toBeVisible();
    await expect(Apply.verifyFirstMessage).toBeHidden();
  });
});
