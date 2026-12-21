import type { ClaimStatus, PolicyStatus } from '../types';

type AnyStatus = PolicyStatus | ClaimStatus;

const STATUS_VARIANT: Record<AnyStatus, string> = {
  ACTIVE: 'badge-success',
  APPROVED: 'badge-success',
  SUBMITTED: 'badge-info',
  UNDER_REVIEW: 'badge-warning',
  REJECTED: 'badge-danger',
  CANCELLED: 'badge-danger',
  EXPIRED: 'badge-neutral',
  CLOSED: 'badge-neutral',
};

const STATUS_LABELS: Record<AnyStatus, string> = {
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  CANCELLED: 'CANCELLED',
  SUBMITTED: 'SUBMITTED',
  UNDER_REVIEW: 'UNDER REVIEW',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CLOSED: 'CLOSED',
};

interface StatusBadgeProps {
  status: AnyStatus;
  'data-testid'?: string;
}

export function StatusBadge({ status, 'data-testid': testId }: StatusBadgeProps) {
  return (
    <span className={`badge ${STATUS_VARIANT[status]}`} data-testid={testId}>
      <span className="badge-dot" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
