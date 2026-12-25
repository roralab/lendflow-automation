import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-14.json');
const data = loadJsonData<TestData>('@/customer-web/tc-14.json');

test.beforeEach('Setup: open the sign-in page', async ({ ui }) => {
  await ui.CustomerWeb.Login.open();
  await expect(ui.CustomerWeb.Login.phoneInput).toBeVisible();
});

test('@TC-14 @REGRESSION Verify that the mobile number field takes ten digits only', async ({ ui }) => {
  const { Login } = ui.CustomerWeb;

  for (const { typed, shown } of data.entries) {
    await test.step(`Type "${typed}": the field shows "${shown}"`, async () => {
      await Login.typePhone(typed);
      await expect(Login.phoneInput).toHaveValue(shown);
    });
  }
});
