-- Apex Claims Management Platform (MVP)
-- PostgreSQL Database Schema (per docs/FRD.md)
-- All timestamps are stored in UTC (TIMESTAMPTZ).
-- All USD monetary values use NUMERIC(12,2) for exact decimal precision.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('POLICYHOLDER', 'ADJUSTER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS policies (
  id SERIAL PRIMARY KEY,
  policy_number VARCHAR(30) UNIQUE NOT NULL,
  user_id INTEGER NOT NULL REFERENCES users(id),
  policy_type VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('ACTIVE', 'EXPIRED', 'CANCELLED')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  coverage_limit NUMERIC(12,2) NOT NULL CHECK (coverage_limit > 0),
  deductible NUMERIC(12,2) NOT NULL CHECK (deductible >= 0),
  CONSTRAINT chk_policies_date_range CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS claims (
  id SERIAL PRIMARY KEY,
  claim_number VARCHAR(30) UNIQUE NOT NULL,
  policy_id INTEGER NOT NULL REFERENCES policies(id),
  policyholder_id INTEGER NOT NULL REFERENCES users(id),
  incident_date DATE NOT NULL,
  claimed_amount NUMERIC(12,2) NOT NULL CHECK (claimed_amount > 0),
  approved_payout NUMERIC(12,2) NOT NULL DEFAULT 0.00 CHECK (approved_payout >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'SUBMITTED' CHECK (status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED')),
  description TEXT NOT NULL,
  rejection_reason TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS claim_audit_logs (
  id SERIAL PRIMARY KEY,
  claim_id INTEGER NOT NULL REFERENCES claims(id),
  changed_by INTEGER NOT NULL REFERENCES users(id),
  old_status VARCHAR(20) NULL CHECK (old_status IS NULL OR old_status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED')),
  new_status VARCHAR(20) NOT NULL CHECK (new_status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED')),
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common query & RBAC isolation lookups
CREATE INDEX IF NOT EXISTS idx_policies_user_id ON policies(user_id);
CREATE INDEX IF NOT EXISTS idx_claims_policyholder_id ON claims(policyholder_id);
CREATE INDEX IF NOT EXISTS idx_claims_policy_id ON claims(policy_id);
CREATE INDEX IF NOT EXISTS idx_claims_status ON claims(status);
CREATE INDEX IF NOT EXISTS idx_claim_audit_logs_claim_id ON claim_audit_logs(claim_id);
