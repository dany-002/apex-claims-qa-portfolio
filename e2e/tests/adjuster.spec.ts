import { test, expect } from '@playwright/test';

// Log in as Adjuster before every test in this file
test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-email').fill('adjuster@apexclaims.com');
  await page.getByTestId('login-password').fill('Password123!');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL('/adjuster');
});

test('Adjuster can review and approve a submitted claim', async ({ page }) => {
  // 1. Confirm the Adjuster Workbench loaded
  await expect(page.getByText('Adjuster Review Workbench')).toBeVisible();

  // 2. Click the first SUBMITTED row in the table so its action buttons appear
  await page.getByRole('row', { name: /SUBMITTED/i }).first().click();

  // 3. Click "Start Review" on the right-hand panel
  const startReviewBtn = page.getByRole('button', { name: /start review/i }).first();
  await expect(startReviewBtn).toBeVisible();
  await startReviewBtn.click();

  // 4. Click "Approve" now that the claim is UNDER_REVIEW
  const approveBtn = page.getByRole('button', { name: /approve/i }).first();
  await expect(approveBtn).toBeVisible();
  await approveBtn.click();

  // 5. Referee check: confirm an APPROVED badge is visible
  await expect(page.getByText('APPROVED').first()).toBeVisible();
});