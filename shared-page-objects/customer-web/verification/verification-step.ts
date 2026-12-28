import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

/** What the four steps of the identity verification have in common. */
export class VerificationStep extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get title(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  get steps(): Locator {
    return this.page.getByRole('list', { name: 'Account setup' }).getByRole('listitem');
  }

  get currentStep(): Locator {
    return this.steps.and(this.page.locator('[aria-current="step"]'));
  }
}
