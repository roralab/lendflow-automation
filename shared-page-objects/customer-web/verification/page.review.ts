import type { Locator, Page } from '@playwright/test';
import { VerificationStep } from './verification-step';

/** Step 4: everything entered so far, to check before sending it to the bank. */
export class ReviewPage extends VerificationStep {
  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      submitButton: this.page.getByTestId('onboarding-submit'),
    };
  }

  /** The values from top to bottom, without their labels. */
  get values(): Locator {
    return this.page.getByRole('definition');
  }

  async submitForReview(): Promise<void> {
    await this.elements.submitButton.click();
  }
}
