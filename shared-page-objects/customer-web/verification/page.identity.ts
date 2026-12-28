import type { Locator, Page } from '@playwright/test';
import { VerificationStep } from './verification-step';

/** Step 1: photos of the ID card, the details read from them, then a selfie. */
export class IdentityPage extends VerificationStep {
  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      frontInput: this.front.locator('input[type="file"]'),
      backInput: this.back.locator('input[type="file"]'),
      readCardButton: this.page.getByTestId('id-card-submit'),
      confirmDetailsButton: this.page.getByTestId('ocr-confirm'),
      selfieInput: this.page.getByTestId('selfie').locator('input[type="file"]'),
      checkSelfieButton: this.page.getByTestId('selfie-submit'),
      continueButton: this.page.getByTestId('to-details'),
    };
  }

  get front(): Locator {
    return this.page.getByTestId('id-front');
  }

  get back(): Locator {
    return this.page.getByTestId('id-back');
  }

  get errors(): Locator {
    return this.page.getByRole('alert');
  }

  get fullNameInput(): Locator {
    return this.page.getByTestId('ocr-full-name');
  }

  get dateOfBirthInput(): Locator {
    return this.page.getByTestId('ocr-dob');
  }

  get idNumber(): Locator {
    return this.page.getByTestId('ocr-id-number');
  }

  get selfieTitle(): Locator {
    return this.page.getByRole('heading', { name: '2. Take a selfie' });
  }

  get passedCard(): Locator {
    return this.page.getByTestId('ekyc-passed');
  }

  get faceMatch(): Locator {
    return this.page.getByTestId('face-score');
  }

  async chooseIdCard(frontPath: string, backPath: string): Promise<void> {
    await this.elements.frontInput.setInputFiles(frontPath);
    await this.elements.backInput.setInputFiles(backPath);
  }

  async readIdCard(): Promise<void> {
    await this.elements.readCardButton.click();
  }

  async confirmDetails(): Promise<void> {
    await this.elements.confirmDetailsButton.click();
  }

  async checkSelfie(selfiePath: string): Promise<void> {
    await this.elements.selfieInput.setInputFiles(selfiePath);
    await this.elements.checkSelfieButton.click();
  }

  async continueToDetails(): Promise<void> {
    await this.elements.continueButton.click();
  }
}
