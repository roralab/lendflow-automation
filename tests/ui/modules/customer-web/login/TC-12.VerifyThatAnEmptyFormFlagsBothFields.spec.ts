import { test, expect } from '@/fixtures/ui.fixtures';
import { recordRequests, SIGN_IN_API } from '@/helpers/requests';

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-12 @REGRESSION Verify that an empty form flags both fields', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;
  const signInRequests = recordRequests(page, SIGN_IN_API);

  await test.step('Submit the empty form', async () => {
    await Login.submit();
  });

  await test.step('Both fields are flagged and nothing is sent', async () => {
    await expect(Login.phoneError).toHaveText('Enter your mobile number.');
    await expect(Login.passwordError).toHaveText('Enter a password.');
    expect(signInRequests).toHaveLength(0);
  });
});
