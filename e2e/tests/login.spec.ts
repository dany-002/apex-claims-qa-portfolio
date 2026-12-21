import { test, expect } from '@playwright/test';

test('Alice can log in and see her dashboard', async ({ page }) => {
  await page.goto('http://localhost:5173/login');

  await page.getByTestId('login-email').fill('alice@example.com');
  await page.getByTestId('login-password').fill('Password123!');
  await page.getByTestId('login-submit').click();

  await expect(page).toHaveURL('http://localhost:5173/dashboard');
  await expect(page.getByText('Welcome back, Alice')).toBeVisible();
});