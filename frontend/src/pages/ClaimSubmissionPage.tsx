import { ArrowLeft, Calculator, Send, ShieldAlert } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CollapsibleBanner } from '../components/CollapsibleBanner';
import { MagneticButton } from '../components/MagneticButton';
import { Navbar } from '../components/Navbar';
import { StatusBadge } from '../components/StatusBadge';
import { ApiError, api } from '../services/api';
import type { Policy } from '../types';
import {
  calculatePayoutPreview,
  formatUsd,
  getTodayLocalIsoDate,
} from '../utils/format';

export function ClaimSubmissionPage() {
  const navigate = useNavigate();

  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loadingPolicies, setLoadingPolicies] = useState(true);

  const [policyId, setPolicyId] = useState('');
  const [incidentDate, setIncidentDate] = useState(getTodayLocalIsoDate());
  const [claimedAmount, setClaimedAmount] = useState('');
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoadingPolicies(true);
      try {
        const list = await api.getPolicies();
        if (!active) return;
        setPolicies(list);
        const firstActive = list.find((p) => p.status === 'ACTIVE') ?? list[0];
        if (firstActive) {
          setPolicyId(String(firstActive.id));
        }
      } catch (err: unknown) {
        if (!active) return;
        if (err instanceof ApiError) {
          setError({ message: err.message, code: err.code });
        } else {
          setError({ message: 'Unable to load your policies.' });
        }
      } finally {
        if (active) setLoadingPolicies(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const selectedPolicy = useMemo(
    () => policies.find((p) => String(p.id) === policyId) ?? null,
    [policies, policyId]
  );

  const numericAmount = useMemo(() => {
    const trimmed = claimedAmount.trim();
    if (!trimmed) return NaN;
    return Number(trimmed);
  }, [claimedAmount]);

  const payoutPreview = useMemo(() => {
    if (!selectedPolicy || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return 0;
    }
    return calculatePayoutPreview(
      numericAmount,
      selectedPolicy.coverage_limit,
      selectedPolicy.deductible
    );
  }, [numericAmount, selectedPolicy]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsedPolicyId = Number(policyId);
    if (!policyId || !Number.isInteger(parsedPolicyId) || parsedPolicyId <= 0) {
      setError({ message: 'Please select a policy.', code: 'INVALID_POLICY_ID' });
      return;
    }

    if (claimedAmount.trim() === '' || Number.isNaN(numericAmount)) {
      setError({
        message: 'claimed_amount must be a valid number greater than 0.00.',
        code: 'INVALID_CLAIMED_AMOUNT',
      });
      return;
    }

    setSubmitting(true);
    try {
      const created = await api.createClaim({
        policy_id: parsedPolicyId,
        incident_date: incidentDate,
        claimed_amount: numericAmount,
        description,
      });

      navigate('/dashboard', {
        replace: true,
        state: {
          successMessage: `Claim ${created.claim_number} submitted successfully for ${formatUsd(created.claimed_amount)}.`,
        },
      });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({
          message: 'An unexpected error occurred while submitting your claim.',
          code: 'SUBMIT_ERROR',
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="app-shell">
      <Navbar />

      <main className="page-container">
        <div style={{ marginBottom: '0.85rem' }}>
          <Link to="/dashboard" className="btn btn-ghost btn-sm" data-testid="back-to-dashboard">
            <ArrowLeft size={15} />
            Back to Dashboard
          </Link>
        </div>

        <div className="page-header">
          <div>
            <h1 className="page-title">Submit New FNOL Claim</h1>
            <p className="page-subtitle">
              File a First Notice of Loss report against one of your assigned policies.
            </p>
          </div>
        </div>

        <div className="fnol-layout">
          <section className="card">
            <div className="card-header">
              <h2 className="card-title">Claim Details</h2>
              <span className="form-hint">Currency: USD ($)</span>
            </div>

            <div className="card-body">
              <CollapsibleBanner
                open={error !== null}
                variant="error"
                message={error?.message ?? ''}
                code={error?.code}
                onDismiss={() => setError(null)}
                data-testid="claim-form-error"
              />

              {loadingPolicies ? (
                <div className="stack-md">
                  <div className="skeleton-block" style={{ width: '100%', height: '44px' }} />
                  <div className="form-grid-2">
                    <div className="skeleton-block" style={{ width: '100%', height: '44px' }} />
                    <div className="skeleton-block" style={{ width: '100%', height: '44px' }} />
                  </div>
                  <div className="skeleton-block" style={{ width: '100%', height: '108px' }} />
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="form-stack skeleton-handoff-enter"
                  noValidate
                >
                  <div className="form-group">
                    <label htmlFor="claim-policy-select" className="form-label">
                      Policy
                    </label>
                    <select
                      id="claim-policy-select"
                      className="form-select"
                      value={policyId}
                      onChange={(e) => setPolicyId(e.target.value)}
                      data-testid="claim-policy-select"
                    >
                      {policies.length === 0 && <option value="">No policies available</option>}
                      {policies.map((policy) => (
                        <option key={policy.id} value={policy.id}>
                          {policy.policy_number} — {policy.policy_type} ({policy.status}) · Limit{' '}
                          {formatUsd(policy.coverage_limit)} / Deductible{' '}
                          {formatUsd(policy.deductible)}
                        </option>
                      ))}
                    </select>
                    <span className="form-hint">
                      Claims are only accepted against ACTIVE policies within their coverage period.
                    </span>
                  </div>

                  <div className="form-grid-2">
                    <div className="form-group">
                      <label htmlFor="claim-incident-date" className="form-label">
                        Incident Date
                      </label>
                      <input
                        id="claim-incident-date"
                        type="date"
                        className="form-input"
                        value={incidentDate}
                        onChange={(e) => setIncidentDate(e.target.value)}
                        data-testid="claim-incident-date"
                      />
                      <span className="form-hint">Cannot be in the future (UTC).</span>
                    </div>

                    <div className="form-group">
                      <label htmlFor="claim-amount" className="form-label">
                        Claimed Amount (USD)
                      </label>
                      <input
                        id="claim-amount"
                        type="number"
                        step="0.01"
                        placeholder="e.g. 8000.00"
                        className="form-input tabular"
                        value={claimedAmount}
                        onChange={(e) => setClaimedAmount(e.target.value)}
                        data-testid="claim-amount"
                      />
                      <span className="form-hint">Must be greater than $0.00 (max 2 decimals).</span>
                    </div>
                  </div>

                  <div className="form-group">
                    <label htmlFor="claim-description" className="form-label">
                      Incident Description
                    </label>
                    <textarea
                      id="claim-description"
                      className="form-textarea"
                      placeholder="Describe what happened, location, and estimated damage..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      data-testid="claim-description"
                    />
                  </div>

                  <div className="row-wrap" style={{ justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                    <Link to="/dashboard" className="btn btn-secondary">
                      Cancel
                    </Link>
                    <MagneticButton
                      type="submit"
                      className="btn btn-primary"
                      disabled={submitting}
                      data-testid="claim-submit-btn"
                    >
                      <Send size={15} />
                      {submitting ? 'Submitting...' : 'Submit Claim'}
                    </MagneticButton>
                  </div>
                </form>
              )}
            </div>
          </section>

          {/* Side summary card: Selected Policy & Live BR-03 Payout Preview */}
          <aside className="card detail-panel">
            <div className="card-header">
              <h2 className="card-title">
                <Calculator size={16} color="var(--navy-600)" />
                Payout Estimator
              </h2>
              {selectedPolicy && <StatusBadge status={selectedPolicy.status} />}
            </div>
            <div className="card-body stack-md">
              {selectedPolicy ? (
                <>
                  {selectedPolicy.status !== 'ACTIVE' && (
                    <div className="alert alert-error" style={{ padding: '0.7rem 0.85rem' }}>
                      <div className="alert-content">
                        <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                        <span>
                          Policy <strong>{selectedPolicy.policy_number}</strong> is{' '}
                          <strong>{selectedPolicy.status}</strong>. Submitting will be rejected by
                          the API (BR-01).
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="detail-grid">
                    <div className="detail-box">
                      <div className="detail-label">Policy Limit</div>
                      <div className="detail-value tabular">
                        {formatUsd(selectedPolicy.coverage_limit)}
                      </div>
                    </div>
                    <div className="detail-box">
                      <div className="detail-label">Deductible</div>
                      <div className="detail-value tabular">
                        {formatUsd(selectedPolicy.deductible)}
                      </div>
                    </div>
                    <div className="detail-box" style={{ gridColumn: '1 / -1' }}>
                      <div className="detail-label">Effective Coverage Period</div>
                      <div className="detail-value tabular" style={{ fontSize: '0.86rem' }}>
                        {selectedPolicy.start_date} to {selectedPolicy.end_date}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      padding: '1rem',
                      borderRadius: '12px',
                      background: 'var(--accent-soft)',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    <div className="detail-label" style={{ color: 'var(--accent-soft-text)' }}>
                      Estimated Approved Payout
                    </div>
                    <div
                      className="tabular"
                      style={{
                        fontSize: '1.65rem',
                        fontWeight: 700,
                        color: 'var(--accent-soft-text)',
                        marginTop: '0.2rem',
                      }}
                    >
                      {formatUsd(payoutPreview)}
                    </div>
                    <div className="form-hint" style={{ marginTop: '0.35rem' }}>
                      Formula: max(0, min(claimed, limit) − deductible)
                    </div>
                  </div>
                </>
              ) : (
                <p className="empty-state-copy">Select a policy to preview coverage and payout.</p>
              )}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
