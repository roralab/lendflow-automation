import type { Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

/** The menu that every page shows to a signed-in customer. */
export class MenuPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      requestsLink: this.page.getByTestId('nav-requests'),
      overviewLink: this.page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: 'Overview' }),
      notificationsLink: this.page.getByTestId('nav-notifications'),
    };
  }

  async openRequests(): Promise<void> {
    await this.elements.requestsLink.click();
  }

  async openOverview(): Promise<void> {
    await this.elements.overviewLink.click();
  }

  async openNotifications(): Promise<void> {
    await this.elements.notificationsLink.click();
  }
}
