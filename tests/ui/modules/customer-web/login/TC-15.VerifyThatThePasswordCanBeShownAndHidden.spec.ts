import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-15.json');
const data = loadJsonData<TestData>('@/customer-web/tc-15.json');

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-15 @REGRESSION Verify that the password can be shown and hidden', async ({ ui }) => {
  const { Login } = ui.CustomerWeb;

  await test.step('Enter a password: it is hidden', async () => {
    await Login.enterPassword(data.password);
    await expect(Login.passwordInput).toHaveAttribute('type', 'password');
  });

  await test.step('Show the password', async () => {
    await Login.showPassword();
    await expect(Login.passwordInput).toHaveAttribute('type', 'text');
    await expect(Login.passwordInput).toHaveValue(data.password);
  });

  await test.step('Hide the password', async () => {
    await Login.hidePassword();
    await expect(Login.passwordInput).toHaveAttribute('type', 'password');
    await expect(Login.passwordInput).toHaveValue(data.password);
  });
});
