import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { pool } from '../config/db';
import { env } from '../config/env';
import type { AuthTokenPayload, UserRecord } from '../types';
import { AppError } from '../utils/errors';

const router = Router();

/**
 * 1. POST /api/auth/login (Public)
 * Authenticate user and return JWT + user profile.
 */
router.post('/login', async (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  const rawEmail = body?.email;
  const rawPassword = body?.password;

  if (
    typeof rawEmail !== 'string' ||
    typeof rawPassword !== 'string' ||
    rawEmail.trim().length === 0 ||
    rawPassword.length === 0
  ) {
    throw new AppError(400, 'MISSING_CREDENTIALS', 'Email and password are required.');
  }

  const normalizedEmail = rawEmail.trim().toLowerCase();

  const result = await pool.query<UserRecord>(
    `SELECT id, full_name, email, password_hash, role, created_at
     FROM users
     WHERE LOWER(email) = $1`,
    [normalizedEmail]
  );

  const user = result.rows[0];
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const passwordValid = await bcrypt.compare(rawPassword, user.password_hash);
  if (!passwordValid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const payload: AuthTokenPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  const signOptions: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  };

  const token = jwt.sign(payload, env.jwtSecret, signOptions);

  res.status(200).json({
    token,
    user: {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
    },
  });
});

export default router;
