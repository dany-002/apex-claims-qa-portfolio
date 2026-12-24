import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/loginpage';
import { AdjusterPage } from '../pages/adjusterpage';

test.beforeEach(async ({ page, request }) => {
  // 1. Log in as Alice via API to get her token
  const loginRes = await request.post('http://localhost:4000/api/auth/login', {
    data: { email: 'alice@example.com', password: 'Password123!' },
  });
  const loginData = await loginRes.json();

  // 2. Create a fresh SUBMITTED claim via API (so we never run out of data)
  const seedRes = await request.post('http://localhost:4000/api/claims', {
    headers: { Authorization: `Bearer ${loginData.token}` },
    data: {
      policy_id: 1,
      incident_date: '2026-07-01',
      claimed_amount: 3500,
      description: 'Auto-seeded claim for Adjuster test',
    },
  });
  expect(seedRes.status()).toBe(201);

  // 3. Now open Chrome and log in as the Adjuster
  const loginpage = new LoginPage(page);
await loginpage.login('adjuster@apexclaims.com', 'Password123!');
  await expect(page).toHaveURL('/adjuster');
});

test('Adjuster can review and approve a submitted claim', async ({ page }) => {
 const adjusterpage = new AdjusterPage(page);
  await adjusterpage.reviewAndApproveFirstClaim();

  await expect(page.getByText('APPROVED').first()).toBeVisible();
});

test('Adjuster can close an approved claim', async ({ page }) => {
  const adjusterpage = new AdjusterPage(page);
  await adjusterpage.closeFirstApprovedClaim();

  await expect(page.getByText(/moved to CLOSED/i)).toBeVisible();
});

test('Adjuster can reject a claim with a rejection reason', async ({ page }) => {
 const adjusterpage = new AdjusterPage(page);
  await adjusterpage.rejectFirstClaim('Damage occurred outside covered policy terms.');

  await expect(page.getByText('REJECTED').first()).toBeVisible();
});