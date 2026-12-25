import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';
import { recordRequests, SIGN_IN_API } from '@/helpers/requests';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-13.json');
const data = loadJsonData<TestData>('@/customer-web/tc-13.json');

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-13 @REGRESSION Verify that a malformed mobile number is flagged', async ({ page, ui }) => {
  const { Login } = ui.CustomerWeb;
  const signInRequests = recordRequests(page, SIGN_IN_API);

  for (const phone of data.malformedPhones) {
    await test.step(`Submit with ${phone}: it is flagged and nothing is sent`, async () => {
      await Login.login(phone, data.password);
      await expect(Login.phoneInput).toHaveValue(phone);
      await expect(Login.phoneError).toHaveText(
        'Enter a valid 10-digit mobile number starting with 03, 05, 07, 08 or 09.',
      );
      expect(signInRequests).toHaveLength(0);
    });
  }
});
