import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-email').fill('adjuster@apexclaims.com');
  await page.getByTestId('login-password').fill('Password123!');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL('/adjuster');
});

test('Adjuster can review and approve a submitted claim', async ({ page }) => {
  await page.getByRole('row', { name: /SUBMITTED/i }).first().click();
  await page.getByRole('button', { name: /start review/i }).first().click();
  await page.getByRole('button', { name: /approve/i }).first().click();

  await expect(page.getByText('APPROVED').first()).toBeVisible();
});

test('Adjuster can close an approved claim', async ({ page }) => {
  await page.getByText('Approved', { exact: true }).click();
  await page.getByRole('row', { name: /APPROVED/i }).first().click();
  await page.getByRole('button', { name: /close/i }).first().click({ delay: 5500 });

  await expect(page.getByText(/terminal CLOSED state/i)).toBeVisible();
});

test('Adjuster can reject a claim with a rejection reason', async ({ page }) => {
  await page.getByRole('row', { name: /SUBMITTED/i }).first().click();
  await page.getByRole('button', { name: /start review/i }).first().click();
  await page.getByRole('textbox').first().fill('Damage occurred outside covered policy terms.');
  await page.getByRole('button', { name: /reject/i }).first().click();

  await expect(page.getByText('REJECTED').first()).toBeVisible();
});