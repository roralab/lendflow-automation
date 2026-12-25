import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';
import { recordRequests, SIGN_IN_API } from '@/helpers/requests';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-10.json');
const data = loadJsonData<TestData>('@/customer-web/tc-10.json');

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-10 @REGRESSION Verify that an empty mobile number is flagged', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;
  const signInRequests = recordRequests(page, SIGN_IN_API);

  await test.step('Submit with only a password', async () => {
    await Login.enterPassword(data.password);
    await Login.submit();
  });

  await test.step('The mobile number is flagged and nothing is sent', async () => {
    await expect(Login.phoneError).toHaveText('Enter your mobile number.');
    await expect(Login.passwordError).toBeHidden();
    expect(signInRequests).toHaveLength(0);
  });
});
