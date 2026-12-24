import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/loginpage';
import { ClaimsPage } from '../pages/claimspage';

// Runs automatically before EVERY test in this file
test.beforeEach(async ({ page }) => {
  const loginPage = new LoginPage(page);
await loginPage.login('alice@example.com', 'Password123!');
  await expect(page).toHaveURL('/dashboard');
});

test('Alice can submit a valid claim on an ACTIVE policy', async ({ page }) => {
  const claimsPage = new ClaimsPage(page);
  await claimsPage.submitClaim('1', '2026-07-01', '3500', 'Rear bumper damage from parking lot');

  // Referee checks: redirected to dashboard + success banner appears
  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByTestId('claim-form-success')).toBeVisible();
});

test('Expired policy blocks claim submission (BR-01)', async ({ page }) => {

  // Pick Alice's EXPIRED policy (id 2 = POL-2024-002)
  const claimsPage = new ClaimsPage(page);
  await claimsPage.submitClaim('2', '2026-07-01', '2000', 'Claim on expired health policy');

  // Referee checks: red error banner appears + stays on /claims/new
  await expect(page.getByTestId('claim-form-error')).toBeVisible();
  await expect(page).toHaveURL('/claims/new');
});
