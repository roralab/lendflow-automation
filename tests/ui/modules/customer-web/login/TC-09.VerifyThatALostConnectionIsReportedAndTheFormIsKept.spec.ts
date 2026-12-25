import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';
import { SIGN_IN_API } from '@/helpers/requests';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-09.json');
const data = loadJsonData<TestData>('@/customer-web/tc-09.json');

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-09 @REGRESSION Verify that a lost connection is reported and the form is kept', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;

  await test.step('Sign in while the server cannot be reached', async () => {
    await page.route(`**${SIGN_IN_API}`, (route) => route.abort());
    await Login.login(data.phone, data.password);
  });

  await test.step('The connection error is shown and nothing typed is lost', async () => {
    await expect(Login.formError).toHaveText(
      "We couldn't reach LendFlow. Check your connection and try again.",
    );
    await expect(Login.phoneInput).toHaveValue(data.phone);
    await expect(Login.passwordInput).toHaveValue(data.password);
  });
});
