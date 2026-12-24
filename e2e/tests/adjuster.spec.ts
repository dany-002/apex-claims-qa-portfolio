import { test, expect } from '@playwright/test';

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
  console.log(await seedRes.text());
  expect(seedRes.status()).toBe(201);

  // 3. Now open Chrome and log in as the Adjuster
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
  await page.getByRole('button', { name: /hold to close/i }).click({ delay: 6000 });

  await expect(page.getByText(/moved to CLOSED/i)).toBeVisible();
});

test('Adjuster can reject a claim with a rejection reason', async ({ page }) => {
  await page.getByRole('row', { name: /SUBMITTED/i }).first().click();
  await page.getByRole('button', { name: /start review/i }).first().click();
  await page.getByRole('textbox').first().fill('Damage occurred outside covered policy terms.');
  await page.getByRole('button', { name: /reject/i }).first().click();

  await expect(page.getByText('REJECTED').first()).toBeVisible();
});