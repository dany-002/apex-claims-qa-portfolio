import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/loginPage';

test('Alice can log in and see her dashboard', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.login('alice@example.com', 'Password123!');

  await expect(page).toHaveURL('/dashboard');
  await expect(page.getByText('Welcome back, Alice')).toBeVisible();
});

test('Invalid password shows an error and keeps user on login page', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.login('alice@example.com', 'WrongPassword!');

  await expect(page.getByTestId('login-error')).toBeVisible();
  await expect(page).toHaveURL('/login');
});

test('Adjuster can log in and see the dashboard', async ({ page }) => {
  const loginPage = new LoginPage(page);
  await loginPage.login('adjuster@apexclaims.com', 'Password123!');

  await expect(page).toHaveURL('/adjuster');
  await expect(page.getByText('Adjuster Review Workbench')).toBeVisible();
});