import { test, expect } from '@playwright/test';

test('Alice can log in and see her dashboard', async ({ page }) => {
  await page.goto('/login');

  await page.getByTestId('login-email').fill('alice@example.com');
  await page.getByTestId('login-password').fill('Password123!');
  await page.getByTestId('login-submit').click();

  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByText('Welcome back, Alice')).toBeVisible();
});



test('Invalid password shows an error and keeps user on login page', async ({ page }) => {
  await page.goto('/login');

  await page.getByTestId('login-email').fill('alice@example.com');
  await page.getByTestId('login-password').fill('WrongPassword!');
  await page.getByTestId('login-submit').click();

  await expect(page.getByTestId('login-error')).toBeVisible();
  await expect(page).toHaveURL('/login');
});



test('Adjuster can log in and see the  dashboard', async ({ page }) => {
  await page.goto('/login');

  await page.getByTestId('login-email').fill('adjuster@apexclaims.com');
  await page.getByTestId('login-password').fill('Password123!');
  await page.getByTestId('login-submit').click();

  await expect(page).toHaveURL('/adjuster');
  await expect(page.getByText('Adjuster Review Workbench')).toBeVisible();
});