import type { Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

export class DashboardPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      signInButton: this.page.getByTestId('nav-sign-in'),
    };
  }

  async clickSignInButton(): Promise<void> {
    await this.elements.signInButton.click();
  }
}