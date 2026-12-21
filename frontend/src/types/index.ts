export type UserRole = 'POLICYHOLDER' | 'ADJUSTER';

export type PolicyStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED';

export type ClaimStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CLOSED';

export interface User {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface Policy {
  id: number;
  policy_number: string;
  user_id: number;
  policy_type: string;
  status: PolicyStatus;
  start_date: string;
  end_date: string;
  coverage_limit: number;
  deductible: number;
}

export interface ClaimPolicySummary {
  id: number;
  policy_number: string;
  policy_type: string;
  status: PolicyStatus;
  start_date: string;
  end_date: string;
  coverage_limit: number;
  deductible: number;
}

export interface ClaimPolicyholderSummary {
  id: number;
  full_name: string;
  email: string;
}

export interface Claim {
  id: number;
  claim_number: string;
  policy_id: number;
  policyholder_id: number;
  incident_date: string;
  claimed_amount: number;
  approved_payout: number;
  calculated_payout_preview: number;
  status: ClaimStatus;
  description: string;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
  policy: ClaimPolicySummary;
  policyholder: ClaimPolicyholderSummary;
}

export interface AuditLog {
  id: number;
  claim_id: number;
  changed_by: number;
  changed_by_name: string;
  changed_by_email: string;
  changed_by_role: UserRole;
  old_status: ClaimStatus | null;
  new_status: ClaimStatus;
  notes: string | null;
  created_at: string;
}

export interface CreateClaimPayload {
  policy_id: number;
  incident_date: string;
  claimed_amount: number;
  description: string;
}

export interface UpdateClaimStatusPayload {
  status: ClaimStatus;
  rejection_reason?: string;
  notes?: string;
}

export interface ApiErrorPayload {
  error: string;
  code?: string;
}
