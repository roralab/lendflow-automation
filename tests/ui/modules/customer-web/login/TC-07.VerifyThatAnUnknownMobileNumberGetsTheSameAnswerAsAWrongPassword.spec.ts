import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-07.json');
const data = loadJsonData<TestData>('@/customer-web/tc-07.json');

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-07 @REGRESSION Verify that an unknown mobile number gets the same answer as a wrong password', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;

  await test.step('Sign in with a mobile number that is not registered', async () => {
    await Login.login(data.unknownPhone, data.password);
  });

  await test.step('The rejection does not reveal that the account is missing', async () => {
    await expect(Login.formError).toHaveText('Mobile number or password is incorrect.');
    await expect(Login.phoneInput).toHaveValue(data.unknownPhone);
    await expect(page).toHaveURL(/\/sign-in$/);
  });
});
