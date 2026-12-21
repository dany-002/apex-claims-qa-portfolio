const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatUsd(amount: number): string {
  return usdFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  }).format(date) + ' UTC';
}

/**
 * Client-side preview matching backend BR-03 formula:
 * approved_payout = max(0, min(claimed_amount, coverage_limit) - deductible)
 */
export function calculatePayoutPreview(
  claimedAmount: number,
  coverageLimit: number,
  deductible: number
): number {
  if (!Number.isFinite(claimedAmount) || claimedAmount <= 0) return 0;
  const centsClaimed = Math.round(claimedAmount * 100);
  const centsLimit = Math.round(coverageLimit * 100);
  const centsDeductible = Math.round(deductible * 100);
  const capped = Math.min(centsClaimed, centsLimit);
  const payoutCents = Math.max(0, capped - centsDeductible);
  return payoutCents / 100;
}

export function getInitials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function getTodayLocalIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
