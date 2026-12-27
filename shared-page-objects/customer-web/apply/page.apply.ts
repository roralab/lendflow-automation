import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

/** The loan application form. */
export class ApplyPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get title(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  get form(): Locator {
    return this.page.getByTestId('apply-form');
  }

  /** Tells a customer without verification that the form cannot be sent yet. */
  get verifyFirstMessage(): Locator {
    return this.page.getByTestId('apply-unverified');
  }
}
