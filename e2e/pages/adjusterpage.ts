import { Page } from '@playwright/test';

export class AdjusterPage {
  page: Page;

  constructor(page: Page) {
    this.page = page;
  }
  async reviewAndApproveFirstClaim() {
    await this.page.getByRole('row', { name: /SUBMITTED/i }).first().click();
    await this.page.getByRole('button', { name: /start review/i }).first().click();
    await this.page.getByRole('button', { name: /approve/i }).first().click();
  }

  async closeFirstApprovedClaim() {
    await this.page.getByText('Approved', { exact: true }).click();
    await this.page.getByRole('row', { name: /APPROVED/i }).first().click();
    await this.page.getByRole('button', { name: /hold to close/i }).click({ delay: 6000 });
  }

  async rejectFirstClaim(reason: string) {
    await this.page.getByRole('row', { name: /SUBMITTED/i }).first().click();
    await this.page.getByRole('button', { name: /start review/i }).first().click();
    await this.page.getByRole('textbox').first().fill(reason);
    await this.page.getByRole('button', { name: /reject/i }).first().click();
  }
}