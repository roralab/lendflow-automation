import type { Page } from '@playwright/test';
import { VerificationStep } from './verification-step';

export type CustomerDetails = {
  employmentType: string;
  occupation: string;
  employer: string;
  monthlyIncome: string;
  monthlyRepayments: string;
};

/** Step 2: work and income. */
export class DetailsPage extends VerificationStep {
  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      occupationInput: this.page.getByTestId('occupation'),
      employerInput: this.page.getByTestId('employer'),
      monthlyIncomeInput: this.page.getByTestId('monthly-income'),
      monthlyRepaymentsInput: this.page.getByTestId('existing-debt'),
      saveButton: this.page.getByTestId('details-submit'),
    };
  }

  async enterDetails(details: CustomerDetails): Promise<void> {
    await this.page.getByRole('radio', { name: details.employmentType }).check();
    await this.elements.occupationInput.fill(details.occupation);
    await this.elements.employerInput.fill(details.employer);
    await this.elements.monthlyIncomeInput.fill(details.monthlyIncome);
    await this.elements.monthlyRepaymentsInput.fill(details.monthlyRepayments);
  }

  async saveAndContinue(): Promise<void> {
    await this.elements.saveButton.click();
  }
}
