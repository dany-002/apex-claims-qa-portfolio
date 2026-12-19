import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, requireRole } from '../middleware/auth';
import type { PolicyRecord, PolicyResponse } from '../types';
import { numericStringToNumber } from '../utils/money';

const router = Router();

/**
 * 2. GET /api/policies (Policyholder only)
 * Returns all policies belonging to the authenticated Policyholder (BR-06).
 */
router.get('/', authenticate, requireRole('POLICYHOLDER'), async (req, res) => {
  const result = await pool.query<PolicyRecord>(
    `SELECT
       id,
       policy_number,
       user_id,
       policy_type,
       status,
       start_date,
       end_date,
       coverage_limit,
       deductible
     FROM policies
     WHERE user_id = $1
     ORDER BY id ASC`,
    [req.user!.id]
  );

  const policies: PolicyResponse[] = result.rows.map((policy) => ({
    id: policy.id,
    policy_number: policy.policy_number,
    user_id: policy.user_id,
    policy_type: policy.policy_type,
    status: policy.status,
    start_date: policy.start_date,
    end_date: policy.end_date,
    coverage_limit: numericStringToNumber(policy.coverage_limit),
    deductible: numericStringToNumber(policy.deductible),
  }));

  res.status(200).json(policies);
});

export default router;
