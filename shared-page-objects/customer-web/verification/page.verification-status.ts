import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

/** Shown before step 1 while the mobile number is unconfirmed, and after step 4. */
export class VerificationStatusPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      sendCodeButton: this.page.getByTestId('send-phone-code'),
      codeInput: this.page.getByTestId('otp-code'),
      verifyButton: this.page.getByTestId('otp-submit'),
    };
  }

  get status(): Locator {
    return this.page.getByTestId('onboarding-status');
  }

  get phoneNotVerifiedCard(): Locator {
    return this.page.getByTestId('onboarding-phone-unverified');
  }

  get codeForm(): Locator {
    return this.page.getByTestId('otp-form');
  }

  get codeTitle(): Locator {
    return this.page.getByRole('heading', { name: 'Enter the code' });
  }

  /** Holds the code on a test environment that always uses the same one. */
  get codeNotice(): Locator {
    return this.page.getByTestId('otp-fixed-notice');
  }

  get underReviewCard(): Locator {
    return this.page.getByTestId('onboarding-under-review');
  }

  async sendCode(): Promise<void> {
    await this.elements.sendCodeButton.click();
  }

  async verifyCode(code: string): Promise<void> {
    await this.elements.codeInput.fill(code);
    await this.elements.verifyButton.click();
  }
}
