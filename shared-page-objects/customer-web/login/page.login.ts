import type { Locator, Page } from '@playwright/test';
import { BasePage } from '@/shared-page-objects/base-page';

export class LoginPage extends BasePage {
  readonly path = '/sign-in';

  constructor(page: Page) {
    super(page);
  }

  protected get elements() {
    return {
      submitButton: this.page.getByTestId('sign-in-submit'),
      showPasswordButton: this.page.getByRole('button', { name: 'Show password' }),
      hidePasswordButton: this.page.getByRole('button', { name: 'Hide password' }),
    };
  }

  // The locators below are public because the specs assert on them.
  get phoneInput(): Locator {
    return this.page.getByTestId('phone');
  }

  get passwordInput(): Locator {
    return this.page.getByTestId('password');
  }

  get phoneError(): Locator {
    return this.page.getByTestId('signin-phone-error');
  }

  get passwordError(): Locator {
    return this.page.getByTestId('signin-password-error');
  }

  get formError(): Locator {
    return this.page.getByTestId('sign-in-error');
  }

  async open(): Promise<void> {
    await this.navigate(this.path);
  }

  async enterPhone(phone: string): Promise<void> {
    await this.phoneInput.fill(phone);
  }

  /** Types key by key, so the field filters every character as it does for a customer. */
  async typePhone(text: string): Promise<void> {
    await this.phoneInput.clear();
    await this.phoneInput.pressSequentially(text);
  }

  async enterPassword(password: string): Promise<void> {
    await this.passwordInput.fill(password);
  }

  async submit(): Promise<void> {
    await this.elements.submitButton.click();
  }

  async submitTwiceQuickly(): Promise<void> {
    await this.elements.submitButton.dblclick();
  }

  async submitWithEnter(): Promise<void> {
    await this.passwordInput.press('Enter');
  }

  async showPassword(): Promise<void> {
    await this.elements.showPasswordButton.click();
  }

  async hidePassword(): Promise<void> {
    await this.elements.hidePasswordButton.click();
  }

  async login(phone: string, password: string): Promise<void> {
    await this.enterPhone(phone);
    await this.enterPassword(password);
    await this.submit();
  }
}
