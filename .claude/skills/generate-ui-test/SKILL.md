---
name: generate-ui-test
description: Turn a manual test case (ID, title, app, steps, expected results, data) into a Playwright UI test in lendflow-automation, following the project's page object, fixture, test data and naming conventions. Use when asked to write, generate or automate a UI test case for customer-web, banker-web or loan-ops-web.
---

# Generate a UI automation test

Follow these steps in order. Do not skip the verification step.

## 0. Framework map

| Path | Role |
|---|---|
| `playwright.config.ts` | One project per app (`customer-web`, `banker-web`, `loan-ops-web`). `baseURL` comes from `.env.<ENV>`. |
| `shared-page-objects/base-page.ts` | `BasePage`: `navigate`, `waitForURL`, `getCurrentURL`, `reloadPage`, `selectOption`, shared `baseElements` (toast, dialog, loading). |
| `shared-page-objects/<app>/<feature>/page.<feature>.ts` | One page object class per screen. |
| `shared-page-objects/<app>/index.ts` | Registers the app's pages: `export { XxxPage as Xxx } from './xxx/page.xxx';` |
| `shared-page-objects/index.ts` | Registers apps: `export * as CustomerWeb from './customer-web';` |
| `fixtures/ui.fixtures.ts` | Exports `test` (with the `ui` fixture) and `expect`. `createPages` builds every page an app exports. |
| `shared-data-dev/<app>/tc-<nn>.json`, `shared-data-prod/<app>/tc-<nn>.json` | Test data per environment. |
| `shared-data-<env>/<app>/*.enc` | Data that must stay secret, encrypted with `DATA_KEY` of `.env.<env>`. `loadEncryptedData()` in `helpers/data.ts` reads it. To add or change data: `pnpm data:decrypt <env>`, edit the `.secret.json` files, `pnpm data:encrypt <env>`. |
| `helpers/staff-accounts.ts` | `loadStaffAccounts()`: the bank staff accounts from `banker-web/accounts.enc`, such as `kycOfficer`. |
| `helpers/data.ts` | `loadJsonData<T>('@/<app>/tc-<nn>.json')` reads from `shared-data-<ENV>`. |
| `helpers/customer-account.ts`, `helpers/verification.ts` | Preconditions through the API: register a customer, submit an identity verification, approve it as a bank officer. |
| `helpers/random-data.ts` | Random data for new customers: `randomCustomer()`. |
| `test-files/` | Files that tests upload. `helpers/test-files.ts` gives their path: `testFile('an-id-front.png')`. |
| `tests/ui/modules/<app>/<feature>/` | Spec files. |

The `@/` alias maps to the project root (`tsconfig.json`). In `loadJsonData`, `@/` means the `shared-data-<ENV>` folder instead.

App names map to fixture keys as follows: `customer-web` → `CustomerWeb`, `banker-web` → `BankerWeb`, `loan-ops-web` → `LoanOpsWeb`.

## 1. Read the test case

You need: **ID**, **title**, **app**, **preconditions**, **steps**, **expected result per step**, **test data**.

If the app, the expected results or the test data is missing or ambiguous, ask before writing code. Do not guess business behaviour.

Normalise the ID to two digits: `TC-1` → `TC-01`.

## 2. Find the real selectors

Selectors come from the front-end source, never from imagination. The front end lives in the sibling repository `../lendflow-web`:

- Routes: `../lendflow-web/apps/<app>/src/app/App.tsx`
- Screens: `../lendflow-web/apps/<app>/src/features/**`
- Shared components: `../lendflow-web/packages/ui/src/**`

Search for the screen, then read its `data-testid` attributes, e.g. `grep -rn 'data-testid' ../lendflow-web/apps/customer-web/src/features/auth/SignInPage.tsx`.

Locator priority:

1. `page.getByTestId('<data-testid>')`
2. `page.getByRole(role, { name })` when the element has no test id
3. `page.getByLabel(...)` / `page.getByText(...)` for read-only checks

Never use CSS classes, XPath or `nth()` positions. If the element you need has no test id and no accessible name, stop and report it (the front end needs a `data-testid`) instead of writing a fragile locator.

If the front-end repository is not available, ask for the selectors.

## 3. Page objects: reuse first, then extend

1. Check `shared-page-objects/<app>/` for an existing page of that screen. Reuse and extend it.
2. Otherwise create `shared-page-objects/<app>/<feature>/page.<feature>.ts`:

```ts
import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

export class SignInPage extends BasePage {
  readonly path = '/sign-in';

  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      phoneInput: this.page.getByTestId('phone'),
      submitButton: this.page.getByTestId('sign-in-submit'),
    };
  }

  // Exposed only because a spec asserts on it.
  get rejectedCard(): Locator {
    return this.page.getByTestId('sign-in-rejected');
  }

  async open(): Promise<void> {
    await this.navigate(this.path);
  }

  async signIn(phone: string): Promise<void> {
    await this.elements.phoneInput.fill(phone);
    await this.elements.submitButton.click();
  }
}
```

Rules:

- Class `<Feature>Page extends BasePage`; the file name is `page.<feature>.ts`, in kebab-case.
- Locators live in `protected get elements()`. Expose a locator through a public getter only when a spec asserts on it.
- Methods are user actions named by intent (`signIn`, `submitApplication`), not by mechanics (`clickButton2`).
- Navigate with relative paths (`this.navigate('/sign-in')`). The project's `baseURL` supplies the host.
- No `expect` and no `waitForTimeout` inside page objects. Assertions belong to the spec. Playwright auto-waits.
- No test data inside page objects. Values are method parameters.

3. Register a new page in `shared-page-objects/<app>/index.ts`:

```ts
export { SignInPage as SignIn } from './sign-in/page.sign-in';
```

Only page classes whose constructor takes `page` may be exported there.

4. First page of an app that is not in the fixture yet: add `export * as BankerWeb from './banker-web';` to `shared-page-objects/index.ts`, then add one line to `UIFixture` and one line to `use()` in `fixtures/ui.fixtures.ts`:

```ts
BankerWeb: PageObjects<typeof BankerWeb>;   // in UIFixture
BankerWeb: createPages(page, BankerWeb),     // in use()
```

## 4. Test data

Create both files, with the same keys:

- `shared-data-dev/<app>/tc-<nn>.json`
- `shared-data-prod/<app>/tc-<nn>.json`

Rules:

- Keys are camelCase English.
- Never put customer accounts in these files. A test that signs in registers its own customer (see
  section 5, setup and teardown).
- Bank staff cannot register. A test that needs one calls `loadStaffAccounts()` in its setup. Never
  write a staff password, or `DATA_KEY`, in any file that git tracks.
- Never put real customer data or production passwords in these files.
- If the case has no data, do not create the files and do not call `loadJsonData`.

## 5. The spec

Path: `tests/ui/modules/<app>/<feature>/TC-<nn>.<TitleInPascalCase>.spec.ts`

Example: `tests/ui/modules/customer-web/sign-in/TC-02.VerifyThatSignInIsRejectedForUnknownPhone.spec.ts`

```ts
import { test, expect } from '@/fixtures/ui.fixtures';
import { loadJsonData } from '@/helpers/data';

type TestData = typeof import('@/shared-data-dev/customer-web/tc-02.json');
const data = loadJsonData<TestData>('@/customer-web/tc-02.json');

test('@TC-02 @REGRESSION Verify that sign-in is rejected for an unknown phone number', async ({ ui }) => {
  const { SignIn } = ui.CustomerWeb;

  await test.step('Open the sign-in page', async () => {
    await SignIn.open();
  });

  await test.step('Sign in with an unknown phone number', async () => {
    await SignIn.signIn(data.phone);
  });

  await test.step('The rejection card is shown', async () => {
    await expect(SignIn.rejectedCard).toBeVisible();
  });
});
```

Rules:

- Import `test` and `expect` from `@/fixtures/ui.fixtures`, never from `@playwright/test`.
- The title starts with the tag `@TC-<nn>` and exactly one suite tag, followed by the test case title in
  plain English. After every merge to `main` of the backend and the front end, CI runs the
  smoke suite, and the regression suite only if smoke passes:
  - `@SMOKE`: the main path of a feature. If it fails, the feature is unusable.
  - `@REGRESSION`: every other case.
- Use one `test.step` per manual step, named after that step. Its expected result is asserted inside the same step.
- Every test ends with at least one `expect`. Use web-first assertions (`toBeVisible`, `toHaveURL`, `toHaveText`).
- Preconditions go in `test.beforeEach('Setup: …')`, clean-up in `test.afterEach('Teardown: …')`,
  which also runs when the test fails. A test that signs in uses `helpers/customer-account.ts`:

  ```ts
  let customer: CustomerAccount;

  test.beforeEach('Setup: register a customer, open the sign-in page', async ({ request, ui }) => {
    const newCustomer = randomCustomer();
    customer = await createCustomer(request, newCustomer);
    await ui.CustomerWeb.Login.open();
  });

  test.afterEach('Teardown: delete the customer', async ({ request }) => {
    await deleteCustomer(request, customer);
  });
  ```

  Generate the random data in the setup and pass it in. A helper that creates something through the
  API never invents the data itself.

  The bank keeps a customer who has started the identity check. A test that starts it deletes with
  `deleteCustomer(request, customer, { mayBeKept: true })`.

  A test that creates nothing on the server needs no teardown.
- One test case per file. Each test is independent: it creates or loads what it needs and does not depend on another test's state.
- No `test.only`, no `waitForTimeout`, no hard-coded URLs or hosts.
- Everything written is in English.

## 6. Verify

Run from the project root:

```bash
pnpm lint && pnpm typecheck
```

```bash
ENV=dev pnpm exec playwright test --list --grep @TC-<nn>
```

```bash
ENV=dev pnpm exec playwright test --grep @TC-<nn>
```

`ENV` is required by every command that loads test data. The first two must pass. If the app is reachable, the third must pass too. If it cannot run (no app, no `.env.dev`), say so and do not claim the test passes.

## 7. Report back

List the files you created or changed, the selectors you could not find, and the verification result of each command.

## Checklist

- [ ] Selectors come from the front-end source, with test ids preferred
- [ ] Existing page objects are reused; new ones are registered in `<app>/index.ts`
- [ ] Page objects contain no `expect`, no test data and no waits
- [ ] Dev and prod data files exist with the same keys (when the case has data)
- [ ] The spec imports from `@/fixtures/ui.fixtures`, is tagged `@TC-<nn>` and `@SMOKE` or `@REGRESSION`, and has one `test.step` per manual step
- [ ] Type check and `--list` pass; the run result is reported as it is
