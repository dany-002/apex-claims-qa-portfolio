import { test, expect } from '@playwright/test';

test('API: Health check returns 200 OK', async ({ request }) => {
  const response = await request.get('http://localhost:4000/api/health');

  expect(response.status()).toBe(200);
});

test('API: Alice can log in and receive a 200 OK', async ({ request }) => {
  const response = await request.post('http://localhost:4000/api/auth/login', {
    data: {
      email: 'alice@example.com',
      password: 'Password123!',
    },
  });

  expect(response.status()).toBe(200);
});

test('API: Wrong password returns 401 Unauthorized', async ({ request }) => {
  const response = await request.post('http://localhost:4000/api/auth/login', {
    data: {
      email: 'alice@example.com',
      password: 'WrongPassword!',
    },
  });

  expect(response.status()).toBe(401);
});