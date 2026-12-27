import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

export class NotificationsPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  get list(): Locator {
    return this.page.getByTestId('notifications');
  }
}
