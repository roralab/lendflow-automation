import { test, expect } from '@/fixtures/ui.fixtures';
import { createCustomer, deleteCustomer, type CustomerAccount } from '@/helpers/customer-account';
import { randomCustomer } from '@/helpers/random-data';

let customer: CustomerAccount;

test.beforeEach('Setup: register a customer with an unconfirmed mobile number, open the sign-in page', async ({ request, ui }) => {
  const newCustomer = randomCustomer();
  customer = await createCustomer(request, newCustomer, { verified: false });
  await ui.CustomerWeb.Login.open();
});

test.afterEach('Teardown: delete the customer', async ({ request }) => {
  await deleteCustomer(request, customer);
});

test('@TC-20 @REGRESSION Verify that an unconfirmed mobile number must be confirmed before step 1', async ({ page, ui }) => {
  const { Login, Requests, VerificationStatus, Identity } = ui.CustomerWeb;

  await test.step('Login to the system: the "Your requests" page opens', async () => {
    await Login.login(customer.phone, customer.password);
    await expect(page).toHaveURL(/\/app\/requests$/);
    await expect(Requests.title).toHaveText('Your requests');
  });

  await test.step('Look at the "In progress" group: the mobile number is not verified', async () => {
    await expect(Requests.inProgress).toContainText('Identity verification');
    await expect(Requests.verificationStatus).toHaveText('Mobile not verified');
  });

  await test.step('Click "Continue": the mobile number must be verified first', async () => {
    await Requests.continueVerification();
    await expect(VerificationStatus.phoneNotVerifiedCard).toContainText('Verify your mobile number first');
  });

  await test.step('Click "Send me a code": the "Enter the code" form shows', async () => {
    await VerificationStatus.sendCode();
    await expect(VerificationStatus.codeTitle).toBeVisible();
    await expect(VerificationStatus.codeForm).toBeVisible();
  });

  await test.step('Enter the code shown on the page: the verification opens at step 1', async () => {
    await expect(VerificationStatus.codeNotice).toHaveText(/\d{6}/);
    const [code] = (await VerificationStatus.codeNotice.innerText()).match(/\d{6}/)!;
    await VerificationStatus.verifyCode(code);
    await expect(Identity.title).toHaveText('Verify your identity');
    await expect(Identity.currentStep).toContainText('Identity');
  });
});
