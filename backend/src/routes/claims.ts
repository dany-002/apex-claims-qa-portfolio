import { Router } from 'express';
import { pool } from '../config/db';
import { authenticate, requireRole } from '../middleware/auth';
import type {
  AuditLogJoinedRecord,
  ClaimJoinedRecord,
  ClaimStatus,
  PolicyRecord,
} from '../types';
import { getTodayUtcIsoDate, isValidIsoDate } from '../utils/dates';
import { AppError } from '../utils/errors';
import {
  calculateApprovedPayoutDecimal,
  centsToDecimalString,
  numericStringToNumber,
  parsePositiveUsdToCents,
} from '../utils/money';
import {
  ALLOWED_CLAIM_TRANSITIONS,
  isTransitionAllowed,
  isValidClaimStatus,
} from '../utils/stateMachine';

const router = Router();

const CLAIM_SELECT_SQL = `
  SELECT
    c.id,
    c.claim_number,
    c.policy_id,
    c.policyholder_id,
    c.incident_date,
    c.claimed_amount,
    c.approved_payout,
    c.status,
    c.description,
    c.rejection_reason,
    c.created_at,
    c.updated_at,
    p.policy_number,
    p.policy_type,
    p.status AS policy_status,
    p.start_date AS policy_start_date,
    p.end_date AS policy_end_date,
    p.coverage_limit,
    p.deductible,
    u.full_name AS policyholder_name,
    u.email AS policyholder_email
  FROM claims c
  INNER JOIN policies p ON p.id = c.policy_id
  INNER JOIN users u ON u.id = c.policyholder_id
`;

function parsePositiveIntId(raw: string | string[] | undefined, code: string, label: string): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new AppError(400, code, `${label} must be a positive integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new AppError(400, code, `${label} must be a positive integer.`);
  }
  return parsed;
}

function serializeClaim(row: ClaimJoinedRecord) {
  const previewDecimal = calculateApprovedPayoutDecimal(
    row.claimed_amount,
    row.coverage_limit,
    row.deductible
  );

  return {
    id: row.id,
    claim_number: row.claim_number,
    policy_id: row.policy_id,
    policyholder_id: row.policyholder_id,
    incident_date: row.incident_date,
    claimed_amount: numericStringToNumber(row.claimed_amount),
    approved_payout: numericStringToNumber(row.approved_payout),
    calculated_payout_preview: numericStringToNumber(previewDecimal),
    status: row.status,
    description: row.description,
    rejection_reason: row.rejection_reason,
    created_at: row.created_at,
    updated_at: row.updated_at,
    policy: {
      id: row.policy_id,
      policy_number: row.policy_number,
      policy_type: row.policy_type,
      status: row.policy_status,
      start_date: row.policy_start_date,
      end_date: row.policy_end_date,
      coverage_limit: numericStringToNumber(row.coverage_limit),
      deductible: numericStringToNumber(row.deductible),
    },
    policyholder: {
      id: row.policyholder_id,
      full_name: row.policyholder_name,
      email: row.policyholder_email,
    },
  };
}

function serializeAuditLog(row: AuditLogJoinedRecord) {
  return {
    id: row.id,
    claim_id: row.claim_id,
    changed_by: row.changed_by,
    changed_by_name: row.changed_by_name,
    changed_by_email: row.changed_by_email,
    changed_by_role: row.changed_by_role,
    old_status: row.old_status,
    new_status: row.new_status,
    notes: row.notes,
    created_at: row.created_at,
  };
}

/**
 * 3. POST /api/claims (Policyholder only)
 * Submit a new FNOL claim enforcing BR-01, BR-02, BR-06, and BR-07.
 */
router.post('/', authenticate, requireRole('POLICYHOLDER'), async (req, res) => {
  const body = req.body as Record<string, unknown> | undefined;
  const rawPolicyId = body?.policy_id;
  const rawIncidentDate = body?.incident_date;
  const rawClaimedAmount = body?.claimed_amount;
  const rawDescription = body?.description;

  if (typeof rawPolicyId !== 'number' || !Number.isSafeInteger(rawPolicyId) || rawPolicyId <= 0) {
    throw new AppError(400, 'INVALID_POLICY_ID', 'policy_id must be a positive integer.');
  }

  if (!isValidIsoDate(rawIncidentDate)) {
    throw new AppError(
      400,
      'INVALID_INCIDENT_DATE',
      'incident_date must be a valid calendar date in YYYY-MM-DD format.'
    );
  }

  // BR-02: Claimed amount must be a positive numeric value > $0.00 with up to 2 decimal places
  const claimedAmountCents = parsePositiveUsdToCents(rawClaimedAmount);
  if (claimedAmountCents === null) {
    throw new AppError(
      400,
      'INVALID_CLAIMED_AMOUNT',
      'claimed_amount must be a positive number greater than 0.00 with at most 2 decimal places.'
    );
  }

  if (typeof rawDescription !== 'string' || rawDescription.trim().length === 0) {
    throw new AppError(
      400,
      'INVALID_DESCRIPTION',
      'description is required and cannot be empty.'
    );
  }

  const description = rawDescription.trim();
  const claimedAmountDecimal = centsToDecimalString(claimedAmountCents);

  // Verify policy exists and belongs to the authenticated policyholder (BR-06)
  const policyResult = await pool.query<PolicyRecord>(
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
     WHERE id = $1`,
    [rawPolicyId]
  );

  const policy = policyResult.rows[0];
  if (!policy) {
    throw new AppError(404, 'POLICY_NOT_FOUND', `Policy with id ${rawPolicyId} was not found.`);
  }

  if (policy.user_id !== req.user!.id) {
    throw new AppError(
      403,
      'FORBIDDEN_POLICY_ACCESS',
      'You cannot submit a claim against a policy belonging to another policyholder.'
    );
  }

  // BR-01: Policy must be ACTIVE
  if (policy.status !== 'ACTIVE') {
    throw new AppError(
      400,
      'POLICY_NOT_ACTIVE',
      `Claims can only be submitted against ACTIVE policies. Policy ${policy.policy_number} is ${policy.status}.`
    );
  }

  // BR-01: incident_date cannot be in the future (UTC)
  const todayUtc = getTodayUtcIsoDate();
  if (rawIncidentDate > todayUtc) {
    throw new AppError(
      400,
      'FUTURE_INCIDENT_DATE',
      `incident_date (${rawIncidentDate}) cannot be in the future.`
    );
  }

  // BR-01: policy.start_date <= incident_date <= policy.end_date
  if (rawIncidentDate < policy.start_date || rawIncidentDate > policy.end_date) {
    throw new AppError(
      400,
      'INCIDENT_DATE_OUT_OF_RANGE',
      `incident_date (${rawIncidentDate}) must fall within policy coverage period (${policy.start_date} to ${policy.end_date}).`
    );
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const seqResult = await client.query<{ next_id: string }>(
      `SELECT nextval(pg_get_serial_sequence('claims', 'id'))::text AS next_id`
    );
    const nextId = Number(seqResult.rows[0].next_id);
    const year = rawIncidentDate.slice(0, 4);
    const claimNumber = `CLM-${year}-${String(nextId).padStart(4, '0')}`;

    const insertResult = await client.query<{ id: number }>(
      `INSERT INTO claims (
         id,
         claim_number,
         policy_id,
         policyholder_id,
         incident_date,
         claimed_amount,
         approved_payout,
         status,
         description
       )
       VALUES ($1, $2, $3, $4, $5, $6, '0.00', 'SUBMITTED', $7)
       RETURNING id`,
      [
        nextId,
        claimNumber,
        policy.id,
        req.user!.id,
        rawIncidentDate,
        claimedAmountDecimal,
        description,
      ]
    );

    const claimId = insertResult.rows[0].id;

    // BR-07: Immutable audit trail entry for initial submission
    await client.query(
      `INSERT INTO claim_audit_logs (claim_id, changed_by, old_status, new_status, notes)
       VALUES ($1, $2, NULL, 'SUBMITTED', $3)`,
      [claimId, req.user!.id, 'Claim submitted (FNOL).']
    );

    const joinedResult = await client.query<ClaimJoinedRecord>(
      `${CLAIM_SELECT_SQL} WHERE c.id = $1`,
      [claimId]
    );

    await client.query('COMMIT');

    res.status(201).json(serializeClaim(joinedResult.rows[0]));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

/**
 * 4. GET /api/claims (Policyholder, Adjuster)
 * Policyholder: own claims only (BR-06).
 * Adjuster: all claims, optional ?status= filter.
 */
router.get('/', authenticate, async (req, res) => {
  const statusQuery = req.query.status;
  let statusFilter: ClaimStatus | undefined;

  if (statusQuery !== undefined) {
    if (typeof statusQuery !== 'string' || !isValidClaimStatus(statusQuery)) {
      throw new AppError(
        400,
        'INVALID_STATUS_FILTER',
        'status filter must be one of: SUBMITTED, UNDER_REVIEW, APPROVED, REJECTED, CLOSED.'
      );
    }
    statusFilter = statusQuery;
  }

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (req.user!.role === 'POLICYHOLDER') {
    params.push(req.user!.id);
    conditions.push(`c.policyholder_id = $${params.length}`);
  }

  if (statusFilter) {
    params.push(statusFilter);
    conditions.push(`c.status = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await pool.query<ClaimJoinedRecord>(
    `${CLAIM_SELECT_SQL} ${whereClause} ORDER BY c.created_at DESC, c.id DESC`,
    params
  );

  res.status(200).json(result.rows.map(serializeClaim));
});

/**
 * 5. GET /api/claims/:id (Policyholder, Adjuster)
 * Get single claim details + linked policy & calculated payout preview.
 */
router.get('/:id', authenticate, async (req, res) => {
  const claimId = parsePositiveIntId(req.params.id, 'INVALID_CLAIM_ID', 'Claim id');

  const result = await pool.query<ClaimJoinedRecord>(
    `${CLAIM_SELECT_SQL} WHERE c.id = $1`,
    [claimId]
  );

  const claim = result.rows[0];
  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', `Claim with id ${claimId} was not found.`);
  }

  if (req.user!.role === 'POLICYHOLDER' && claim.policyholder_id !== req.user!.id) {
    throw new AppError(
      403,
      'FORBIDDEN_CLAIM_ACCESS',
      'You do not have permission to view another policyholder\'s claim.'
    );
  }

  res.status(200).json(serializeClaim(claim));
});

/**
 * 6. PATCH /api/claims/:id/status (Adjuster only)
 * Transition claim status enforcing BR-03, BR-04, BR-05, BR-06, and BR-07.
 */
router.patch('/:id/status', authenticate, requireRole('ADJUSTER'), async (req, res) => {
  const claimId = parsePositiveIntId(req.params.id, 'INVALID_CLAIM_ID', 'Claim id');
  const body = req.body as Record<string, unknown> | undefined;
  const targetStatus = body?.status;
  const rawRejectionReason = body?.rejection_reason;
  const rawNotes = body?.notes;

  if (!isValidClaimStatus(targetStatus)) {
    throw new AppError(
      400,
      'INVALID_STATUS',
      'status must be one of: SUBMITTED, UNDER_REVIEW, APPROVED, REJECTED, CLOSED.'
    );
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Lock the claim row for the duration of the state transition
    const existingResult = await client.query<{
      id: number;
      status: ClaimStatus;
      claimed_amount: string;
      approved_payout: string;
      rejection_reason: string | null;
      coverage_limit: string;
      deductible: string;
    }>(
      `SELECT
         c.id,
         c.status,
         c.claimed_amount,
         c.approved_payout,
         c.rejection_reason,
         p.coverage_limit,
         p.deductible
       FROM claims c
       INNER JOIN policies p ON p.id = c.policy_id
       WHERE c.id = $1
       FOR UPDATE OF c`,
      [claimId]
    );

    const existing = existingResult.rows[0];
    if (!existing) {
      throw new AppError(404, 'CLAIM_NOT_FOUND', `Claim with id ${claimId} was not found.`);
    }

    // BR-04: Strict claim lifecycle state machine
    if (!isTransitionAllowed(existing.status, targetStatus)) {
      const allowed = ALLOWED_CLAIM_TRANSITIONS[existing.status];
      const allowedText = allowed.length > 0 ? allowed.join(', ') : 'none (terminal state)';
      throw new AppError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Cannot transition claim from ${existing.status} to ${targetStatus}. Allowed next status(es): ${allowedText}.`
      );
    }

    let nextApprovedPayout = existing.approved_payout;
    let nextRejectionReason: string | null = existing.rejection_reason;
    const trimmedNotes =
      typeof rawNotes === 'string' && rawNotes.trim().length > 0 ? rawNotes.trim() : null;
    let auditNotes: string;

    if (targetStatus === 'UNDER_REVIEW') {
      auditNotes = trimmedNotes ?? 'Claim moved to under review.';
    } else if (targetStatus === 'APPROVED') {
      // BR-03: Automated payout calculation formula
      nextApprovedPayout = calculateApprovedPayoutDecimal(
        existing.claimed_amount,
        existing.coverage_limit,
        existing.deductible
      );
      auditNotes = trimmedNotes ?? `Claim approved. Approved payout: $${nextApprovedPayout}.`;
    } else if (targetStatus === 'REJECTED') {
      // BR-05: Mandatory rejection reason (min 10 non-whitespace characters)
      if (typeof rawRejectionReason !== 'string' || rawRejectionReason.trim().length < 10) {
        throw new AppError(
          400,
          'INVALID_REJECTION_REASON',
          'A rejection_reason of at least 10 characters is required when rejecting a claim.'
        );
      }
      const trimmedReason = rawRejectionReason.trim();
      nextApprovedPayout = '0.00';
      nextRejectionReason = trimmedReason;
      auditNotes = trimmedReason;
    } else {
      // targetStatus === 'CLOSED'
      auditNotes = trimmedNotes ?? 'Claim finalized and closed.';
    }

    await client.query(
      `UPDATE claims
       SET
         status = $1,
         approved_payout = $2,
         rejection_reason = $3,
         updated_at = NOW()
       WHERE id = $4`,
      [targetStatus, nextApprovedPayout, nextRejectionReason, claimId]
    );

    // BR-07: Immutable audit trail entry for status transition
    await client.query(
      `INSERT INTO claim_audit_logs (claim_id, changed_by, old_status, new_status, notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [claimId, req.user!.id, existing.status, targetStatus, auditNotes]
    );

    const updatedResult = await client.query<ClaimJoinedRecord>(
      `${CLAIM_SELECT_SQL} WHERE c.id = $1`,
      [claimId]
    );

    await client.query('COMMIT');

    res.status(200).json(serializeClaim(updatedResult.rows[0]));
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
});

/**
 * 7. GET /api/claims/:id/audit-logs (Policyholder, Adjuster)
 * Return chronological audit trail for a claim (BR-06, BR-07).
 */
router.get('/:id/audit-logs', authenticate, async (req, res) => {
  const claimId = parsePositiveIntId(req.params.id, 'INVALID_CLAIM_ID', 'Claim id');

  const claimResult = await pool.query<{ id: number; policyholder_id: number }>(
    `SELECT id, policyholder_id FROM claims WHERE id = $1`,
    [claimId]
  );

  const claim = claimResult.rows[0];
  if (!claim) {
    throw new AppError(404, 'CLAIM_NOT_FOUND', `Claim with id ${claimId} was not found.`);
  }

  if (req.user!.role === 'POLICYHOLDER' && claim.policyholder_id !== req.user!.id) {
    throw new AppError(
      403,
      'FORBIDDEN_CLAIM_ACCESS',
      'You do not have permission to view audit logs for another policyholder\'s claim.'
    );
  }

  const logsResult = await pool.query<AuditLogJoinedRecord>(
    `SELECT
       al.id,
       al.claim_id,
       al.changed_by,
       u.full_name AS changed_by_name,
       u.email AS changed_by_email,
       u.role AS changed_by_role,
       al.old_status,
       al.new_status,
       al.notes,
       al.created_at
     FROM claim_audit_logs al
     INNER JOIN users u ON u.id = al.changed_by
     WHERE al.claim_id = $1
     ORDER BY al.created_at ASC, al.id ASC`,
    [claimId]
  );

  res.status(200).json(logsResult.rows.map(serializeAuditLog));
});

export default router;
