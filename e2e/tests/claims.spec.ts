import { test, expect } from '@playwright/test';

// Runs automatically before EVERY test in this file
test.beforeEach(async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-email').fill('alice@example.com');
  await page.getByTestId('login-password').fill('Password123!');
  await page.getByTestId('login-submit').click();
  await expect(page).toHaveURL('/dashboard');
});

test('Alice can submit a valid claim on an ACTIVE policy', async ({ page }) => {
  await page.goto('/claims/new');

  // Pick Alice's ACTIVE policy (id 1 = POL-2026-001)
  await page.getByTestId('claim-policy-select').selectOption('1');
  await page.getByTestId('claim-incident-date').fill('2026-07-01');
  await page.getByTestId('claim-amount').fill('3500');
  await page.getByTestId('claim-description').fill('Rear bumper damage from parking lot');
  await page.getByTestId('claim-submit-btn').click();

  // Referee checks: redirected to dashboard + success banner appears
  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByTestId('claim-form-success')).toBeVisible();
});

test('Expired policy blocks claim submission (BR-01)', async ({ page }) => {
  await page.goto('/claims/new');

  // Pick Alice's EXPIRED policy (id 2 = POL-2024-002)
  await page.getByTestId('claim-policy-select').selectOption('2');
  await page.getByTestId('claim-incident-date').fill('2026-07-01');
  await page.getByTestId('claim-amount').fill('2000');
  await page.getByTestId('claim-description').fill('Claim on expired health policy');
  await page.getByTestId('claim-submit-btn').click();

  // Referee checks: red error banner appears + stays on /claims/new
  await expect(page.getByTestId('claim-form-error')).toBeVisible();
  await expect(page).toHaveURL('/claims/new');
});
