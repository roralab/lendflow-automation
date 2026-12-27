import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

/** Where a customer lands after signing in. */
export class RequestsPage extends BasePage {
  readonly path = '/app/requests';

  constructor(page: Page) {
    super(page);
  }

  get title(): Locator {
    return this.page.getByRole('heading', { level: 1 });
  }

  /** The requests in the "In progress" group. */
  get inProgress(): Locator {
    return this.page.getByTestId('requests-in_progress').getByRole('article');
  }

  get verification(): Locator {
    return this.page.getByTestId('request-verification');
  }

  get verificationStatus(): Locator {
    return this.verification.getByTestId('request-status');
  }

  get continueVerificationLink(): Locator {
    return this.verification.getByTestId('request-action');
  }

  get applyLink(): Locator {
    return this.page.getByTestId('requests-apply');
  }

  /** Names the signed-in customer in the header. Its title is their mobile number. */
  get signedInCustomer(): Locator {
    return this.page.getByTestId('user-chip');
  }

  async open(): Promise<void> {
    await this.navigate(this.path);
  }

  async continueVerification(): Promise<void> {
    await this.continueVerificationLink.click();
  }

  async applyForALoan(): Promise<void> {
    await this.applyLink.click();
  }
}
