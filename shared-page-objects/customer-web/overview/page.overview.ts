import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

export class OverviewPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      continueSetupLink: this.page.getByRole('link', { name: 'Continue account setup' }),
    };
  }

  get accountSetup(): Locator {
    return this.page.getByTestId('onboarding-card');
  }

  get accountSetupStatus(): Locator {
    return this.page.getByTestId('dashboard-onboarding-status');
  }

  async continueAccountSetup(): Promise<void> {
    await this.elements.continueSetupLink.click();
  }
}
