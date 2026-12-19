import type { ClaimStatus } from '../types';

export const ALL_CLAIM_STATUSES: readonly ClaimStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'CLOSED',
] as const;

/**
 * BR-04: Strict Claim Lifecycle State Machine
 */
export const ALLOWED_CLAIM_TRANSITIONS: Readonly<Record<ClaimStatus, readonly ClaimStatus[]>> = {
  SUBMITTED: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['APPROVED', 'REJECTED'],
  APPROVED: ['CLOSED'],
  REJECTED: ['CLOSED'],
  CLOSED: [],
};

export function isValidClaimStatus(value: unknown): value is ClaimStatus {
  return typeof value === 'string' && (ALL_CLAIM_STATUSES as readonly string[]).includes(value);
}

export function isTransitionAllowed(from: ClaimStatus, to: ClaimStatus): boolean {
  return ALLOWED_CLAIM_TRANSITIONS[from].includes(to);
}
