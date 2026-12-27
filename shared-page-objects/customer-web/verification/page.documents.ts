import type { Locator, Page } from '@playwright/test';
import { VerificationStep } from './verification-step';

/** Step 3: the papers that support the details. */
export class DocumentsPage extends VerificationStep {
  constructor(page: Page) {
    super(page);
  }

  get proofOfIncome(): Locator {
    return this.page.getByTestId('doc-INCOME_PROOF');
  }

  get employmentContract(): Locator {
    return this.page.getByTestId('doc-EMPLOYMENT_CONTRACT');
  }

  get continueButton(): Locator {
    return this.page.getByTestId('documents-continue');
  }

  async uploadProofOfIncome(filePath: string): Promise<void> {
    await this.fileInput(this.proofOfIncome).setInputFiles(filePath);
  }

  async uploadEmploymentContract(filePath: string): Promise<void> {
    await this.fileInput(this.employmentContract).setInputFiles(filePath);
  }

  async continueToReview(): Promise<void> {
    await this.continueButton.click();
  }

  /** Each document also has an input that opens the phone's camera, which `capture` marks. */
  private fileInput(document: Locator): Locator {
    return document.locator('input[type="file"]:not([capture])');
  }
}
