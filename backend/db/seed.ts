import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const DATABASE_URL = process.env.DATABASE_URL;
const SEED_PASSWORD = 'Password123!';
const BCRYPT_SALT_ROUNDS = 10;

interface SeedUser {
  full_name: string;
  email: string;
  role: 'POLICYHOLDER' | 'ADJUSTER';
}

interface SeedPolicy {
  policy_number: string;
  owner_email: string;
  policy_type: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED';
  start_date: string;
  end_date: string;
  coverage_limit: string;
  deductible: string;
}

const SEED_USERS: SeedUser[] = [
  {
    full_name: 'Alice Johnson',
    email: 'alice@example.com',
    role: 'POLICYHOLDER',
  },
  {
    full_name: 'Bob Smith',
    email: 'bob@example.com',
    role: 'POLICYHOLDER',
  },
  {
    full_name: 'Morgan Reid',
    email: 'adjuster@apexclaims.com',
    role: 'ADJUSTER',
  },
];

const SEED_POLICIES: SeedPolicy[] = [
  {
    policy_number: 'POL-2026-001',
    owner_email: 'alice@example.com',
    policy_type: 'AUTO',
    status: 'ACTIVE',
    start_date: '2026-01-01',
    end_date: '2026-12-31',
    coverage_limit: '10000.00',
    deductible: '1000.00',
  },
  {
    policy_number: 'POL-2024-002',
    owner_email: 'alice@example.com',
    policy_type: 'HEALTH',
    status: 'EXPIRED',
    start_date: '2024-01-01',
    end_date: '2024-12-31',
    coverage_limit: '10000.00',
    deductible: '1000.00',
  },
  {
    policy_number: 'POL-2026-003',
    owner_email: 'alice@example.com',
    policy_type: 'PROPERTY',
    status: 'CANCELLED',
    start_date: '2026-01-01',
    end_date: '2026-12-31',
    coverage_limit: '10000.00',
    deductible: '1000.00',
  },
  {
    policy_number: 'POL-2026-004',
    owner_email: 'bob@example.com',
    policy_type: 'AUTO',
    status: 'ACTIVE',
    start_date: '2026-01-01',
    end_date: '2026-12-31',
    coverage_limit: '5000.00',
    deductible: '500.00',
  },
];

async function seed(): Promise<void> {
  if (!DATABASE_URL) {
    throw new Error(
      'DATABASE_URL is not set. Copy backend/.env.example to backend/.env and configure your PostgreSQL password.'
    );
  }

  const pool = new Pool({ connectionString: DATABASE_URL });
  const client = await pool.connect();

  try {
    const schemaPath = path.resolve(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    const passwordHash = await bcrypt.hash(SEED_PASSWORD, BCRYPT_SALT_ROUNDS);

    await client.query('BEGIN');

    // Ensure all tables and constraints exist before resetting
    await client.query(schemaSql);

    // Safely reset all records and sequences for deterministic IDs
    await client.query(
      'TRUNCATE TABLE claim_audit_logs, claims, policies, users RESTART IDENTITY CASCADE'
    );

    const userIdByEmail = new Map<string, number>();

    for (const user of SEED_USERS) {
      const result = await client.query<{ id: number }>(
        `INSERT INTO users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [user.full_name, user.email, passwordHash, user.role]
      );
      userIdByEmail.set(user.email, result.rows[0].id);
    }

    for (const policy of SEED_POLICIES) {
      const ownerId = userIdByEmail.get(policy.owner_email);
      if (ownerId === undefined) {
        throw new Error(`Missing seeded user for policy owner email: ${policy.owner_email}`);
      }

      await client.query(
        `INSERT INTO policies (
           policy_number,
           user_id,
           policy_type,
           status,
           start_date,
           end_date,
           coverage_limit,
           deductible
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          policy.policy_number,
          ownerId,
          policy.policy_type,
          policy.status,
          policy.start_date,
          policy.end_date,
          policy.coverage_limit,
          policy.deductible,
        ]
      );
    }

    await client.query('COMMIT');

    console.log('Database schema applied and seed data reset successfully.');
    console.log(`Seeded ${SEED_USERS.length} users (password: ${SEED_PASSWORD}):`);
    for (const user of SEED_USERS) {
      console.log(`  - [${userIdByEmail.get(user.email)}] ${user.email} (${user.role})`);
    }
    console.log(`Seeded ${SEED_POLICIES.length} policies:`);
    for (const policy of SEED_POLICIES) {
      console.log(
        `  - ${policy.policy_number} | ${policy.owner_email} | ${policy.status} | ${policy.start_date}..${policy.end_date} | limit $${policy.coverage_limit} | deductible $${policy.deductible}`
      );
    }
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Seed failed — transaction rolled back.');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
