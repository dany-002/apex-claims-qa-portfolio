// Exact decimal arithmetic in integer cents (BigInt) to eliminate IEEE-754 drift
// for NUMERIC(12,2) USD amounts (max 9,999,999,999.99).

const MAX_NUMERIC_12_2_CENTS = 999_999_999_999n;
const DECIMAL_TWO_PLACES_REGEX = /^\d+(\.\d{1,2})?$/;

/**
 * Parses a positive USD decimal input (BR-02) into exact integer cents.
 * Accepts finite JSON numbers strictly > 0 with at most 2 decimal places.
 * Returns null if invalid.
 */
export function parsePositiveUsdToCents(input: unknown): bigint | null {
  if (typeof input !== 'number' || !Number.isFinite(input) || input <= 0) {
    return null;
  }

  const rawStr = String(input);
  if (!DECIMAL_TWO_PLACES_REGEX.test(rawStr)) {
    return null;
  }

  const cents = decimalStringToCents(rawStr);
  if (cents <= 0n || cents > MAX_NUMERIC_12_2_CENTS) {
    return null;
  }

  return cents;
}

/**
 * Converts a PostgreSQL NUMERIC(12,2) string (e.g., "1250.50") to exact integer cents.
 */
export function decimalStringToCents(value: string): bigint {
  const trimmed = value.trim();
  const isNegative = trimmed.startsWith('-');
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;
  const [wholePart, fracPart = ''] = unsigned.split('.');
  const paddedFrac = (fracPart + '00').slice(0, 2);
  const cents = BigInt(wholePart) * 100n + BigInt(paddedFrac);
  return isNegative ? -cents : cents;
}

/**
 * Formats integer cents to an exact 2-decimal string suitable for PostgreSQL NUMERIC(12,2).
 */
export function centsToDecimalString(cents: bigint): string {
  const isNegative = cents < 0n;
  const abs = isNegative ? -cents : cents;
  const whole = abs / 100n;
  const frac = (abs % 100n).toString().padStart(2, '0');
  return `${isNegative ? '-' : ''}${whole.toString()}.${frac}`;
}

/**
 * Converts a PostgreSQL NUMERIC(12,2) string to a JavaScript number for JSON responses.
 */
export function numericStringToNumber(value: string): number {
  return Number(centsToDecimalString(decimalStringToCents(value)));
}

/**
 * BR-03: Automated Payout Calculation Formula
 * approved_payout = max(0, min(claimed_amount, coverage_limit) - deductible)
 */
export function calculateApprovedPayoutCents(
  claimedAmountCents: bigint,
  coverageLimitCents: bigint,
  deductibleCents: bigint
): bigint {
  const capped = claimedAmountCents < coverageLimitCents ? claimedAmountCents : coverageLimitCents;
  const net = capped - deductibleCents;
  return net > 0n ? net : 0n;
}

/**
 * Computes BR-03 payout from PostgreSQL NUMERIC(12,2) strings and returns an exact "0.00" string.
 */
export function calculateApprovedPayoutDecimal(
  claimedAmount: string,
  coverageLimit: string,
  deductible: string
): string {
  const payoutCents = calculateApprovedPayoutCents(
    decimalStringToCents(claimedAmount),
    decimalStringToCents(coverageLimit),
    decimalStringToCents(deductible)
  );
  return centsToDecimalString(payoutCents);
}
