
import { WebURLs } from '@/helpers/global-path';
import type { Locator, Page } from '@playwright/test';

export class BasePage {
  protected readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  protected get baseElements() {
    return {
      loadingIndicator: this.page.getByTestId('loading-indicator'),
      toastMessage: this.page.getByRole('alert'),
      dialog: this.page.getByRole('dialog'),
      dialogTitle: this.page.getByRole('heading', { level: 2 }),
      dialogCloseButton: this.page.getByRole('button', {
        name: 'Close',
      }),
    };
  }

  async navigate(path: string): Promise<void> {
    await this.page.goto(path);
  }

  async selectOption(locator: Locator, value: string): Promise<void> {
    await locator.selectOption(value);
  }

  async getCurrentURL(): Promise<string> {
    return this.page.url();
  }

  async waitForURL(url: string | RegExp): Promise<void> {
    await this.page.waitForURL(url);
  }

  async reloadPage(): Promise<void> {
    await this.page.reload();
  }

  async goToCustomerWeb(): Promise<void> {
    await this.navigate(WebURLs.CustomerWeb);
  }
}
