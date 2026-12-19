export type UserRole = 'POLICYHOLDER' | 'ADJUSTER';

export type PolicyStatus = 'ACTIVE' | 'EXPIRED' | 'CANCELLED';

export type ClaimStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CLOSED';

export interface AuthTokenPayload {
  userId: number;
  email: string;
  role: UserRole;
}

export interface AuthenticatedUser {
  id: number;
  email: string;
  role: UserRole;
}

export interface UserRecord {
  id: number;
  full_name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  created_at: Date;
}

export interface PolicyRecord {
  id: number;
  policy_number: string;
  user_id: number;
  policy_type: string;
  status: PolicyStatus;
  start_date: string;
  end_date: string;
  coverage_limit: string;
  deductible: string;
}

export interface PolicyResponse {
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

export interface ClaimJoinedRecord {
  id: number;
  claim_number: string;
  policy_id: number;
  policyholder_id: number;
  incident_date: string;
  claimed_amount: string;
  approved_payout: string;
  status: ClaimStatus;
  description: string;
  rejection_reason: string | null;
  created_at: Date;
  updated_at: Date;
  policy_number: string;
  policy_type: string;
  policy_status: PolicyStatus;
  policy_start_date: string;
  policy_end_date: string;
  coverage_limit: string;
  deductible: string;
  policyholder_name: string;
  policyholder_email: string;
}

export interface AuditLogJoinedRecord {
  id: number;
  claim_id: number;
  changed_by: number;
  changed_by_name: string;
  changed_by_email: string;
  changed_by_role: UserRole;
  old_status: ClaimStatus | null;
  new_status: ClaimStatus;
  notes: string | null;
  created_at: Date;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}
