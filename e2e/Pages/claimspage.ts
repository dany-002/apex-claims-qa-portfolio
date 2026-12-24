import { Page } from '@playwright/test';

export class ClaimsPage {
  page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async submitClaim(policyId: string, incidentDate: string, amount: string, description: string) {
    await this.page.goto('/claims/new');
    await this.page.getByTestId('claim-policy-select').selectOption(policyId);
    await this.page.getByTestId('claim-incident-date').fill(incidentDate);
    await this.page.getByTestId('claim-amount').fill(amount);
    await this.page.getByTestId('claim-description').fill(description);
    await this.page.getByTestId('claim-submit-btn').click();
  }
}