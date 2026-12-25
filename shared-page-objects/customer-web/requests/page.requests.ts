import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

/** Where a customer lands after signing in. */
export class RequestsPage extends BasePage {
  readonly path = '/app/requests';

  constructor(page: Page) {
    super(page);
  }

  /** Names the signed-in customer in the header. Its title is their mobile number. */
  get signedInCustomer(): Locator {
    return this.page.getByTestId('user-chip');
  }

  async open(): Promise<void> {
    await this.navigate(this.path);
  }
}
