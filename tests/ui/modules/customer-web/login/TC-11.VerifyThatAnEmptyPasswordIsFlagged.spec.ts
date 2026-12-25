import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';
import { recordRequests, SIGN_IN_API } from '@/helpers/requests';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-11.json');
const data = loadJsonData<TestData>('@/customer-web/tc-11.json');

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-11 @REGRESSION Verify that an empty password is flagged', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;
  const signInRequests = recordRequests(page, SIGN_IN_API);

  await test.step('Submit with only a mobile number', async () => {
    await Login.enterPhone(data.phone);
    await Login.submit();
  });

  await test.step('The password is flagged and nothing is sent', async () => {
    await expect(Login.passwordError).toHaveText('Enter a password.');
    await expect(Login.phoneError).toBeHidden();
    expect(signInRequests).toHaveLength(0);
  });
});
