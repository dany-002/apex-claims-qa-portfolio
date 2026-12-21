import {
  CalendarDays,
  FilePlus2,
  FileText,
  History,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuditTimeline } from '../components/AuditTimeline';
import { CollapsibleBanner } from '../components/CollapsibleBanner';
import { MagneticButton } from '../components/MagneticButton';
import { Navbar } from '../components/Navbar';
import { SearchExpand } from '../components/SearchExpand';
import { StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { ApiError, api } from '../services/api';
import type { AuditLog, Claim, Policy } from '../types';
import { formatUsd } from '../utils/format';

interface LocationState {
  successMessage?: string;
}

export function PolicyholderDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = (location.state as LocationState | null) ?? null;

  const [policies, setPolicies] = useState<Policy[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    locationState?.successMessage ?? null
  );
  const [searchQuery, setSearchQuery] = useState('');

  // Audit history inspector
  const [selectedClaim, setSelectedClaim] = useState<Claim | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [policiesData, claimsData] = await Promise.all([
        api.getPolicies(),
        api.getClaims(),
      ]);
      setPolicies(policiesData);
      setClaims(claimsData);
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: 'Failed to load dashboard data.' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Clear router state after consuming success banner so page refresh doesn't re-show it
  useEffect(() => {
    if (locationState?.successMessage) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, locationState?.successMessage, navigate]);

  async function openClaimAudit(claim: Claim) {
    if (selectedClaim?.id === claim.id) {
      setSelectedClaim(null);
      return;
    }
    setSelectedClaim(claim);
    setAuditLoading(true);
    setAuditError(null);
    try {
      const logs = await api.getAuditLogs(claim.id);
      setAuditLogs(logs);
    } catch (err: unknown) {
      setAuditError(err instanceof ApiError ? err.message : 'Unable to load audit logs.');
    } finally {
      setAuditLoading(false);
    }
  }

  const filteredClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return claims;
    return claims.filter(
      (claim) =>
        claim.claim_number.toLowerCase().includes(q) ||
        claim.policy.policy_number.toLowerCase().includes(q) ||
        claim.status.toLowerCase().includes(q) ||
        claim.description.toLowerCase().includes(q)
    );
  }, [claims, searchQuery]);

  const activePolicyCount = policies.filter((p) => p.status === 'ACTIVE').length;
  const totalClaimed = claims.reduce((sum, c) => sum + c.claimed_amount, 0);
  const totalApprovedPayout = claims.reduce((sum, c) => sum + c.approved_payout, 0);

  return (
    <div className="app-shell">
      <Navbar />

      <main className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Welcome back, {user?.full_name.split(' ')[0]}</h1>
            <p className="page-subtitle">
              Manage your insurance policies, submit new FNOL claims, and track payout status.
            </p>
          </div>
          <MagneticButton
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/claims/new')}
            data-testid="dashboard-new-claim-btn"
          >
            <FilePlus2 size={16} />
            Submit New Claim
          </MagneticButton>
        </div>

        <CollapsibleBanner
          open={successMessage !== null}
          variant="success"
          message={successMessage ?? ''}
          onDismiss={() => setSuccessMessage(null)}
          data-testid="claim-form-success"
        />

        <CollapsibleBanner
          open={error !== null}
          variant="error"
          message={error?.message ?? ''}
          code={error?.code}
          onDismiss={() => setError(null)}
          data-testid="dashboard-error"
        />

        {/* Summary KPI Strip */}
        <section className="kpi-grid" aria-label="Account summary">
          <div className="kpi-card">
            <span className="kpi-label">Active Policies</span>
            <span className="kpi-value tabular">
              {loading ? <span className="skeleton-block" style={{ display: 'block', width: 48, height: 26 }} /> : activePolicyCount}
            </span>
            <span className="kpi-hint">{policies.length} total assigned</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Submitted Claims</span>
            <span className="kpi-value tabular">
              {loading ? <span className="skeleton-block" style={{ display: 'block', width: 48, height: 26 }} /> : claims.length}
            </span>
            <span className="kpi-hint">Lifetime filings</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Total Claimed</span>
            <span className="kpi-value tabular">
              {loading ? <span className="skeleton-block" style={{ display: 'block', width: 112, height: 26 }} /> : formatUsd(totalClaimed)}
            </span>
            <span className="kpi-hint">USD across all claims</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Approved Payouts</span>
            <span className="kpi-value tabular">
              {loading ? <span className="skeleton-block" style={{ display: 'block', width: 112, height: 26 }} /> : formatUsd(totalApprovedPayout)}
            </span>
            <span className="kpi-hint">Post-deductible net USD</span>
          </div>
        </section>

        {/* Policies Section */}
        <section style={{ marginBottom: '1.75rem' }} aria-label="Assigned policies">
          <div className="row-between" style={{ marginBottom: '0.85rem' }}>
            <h2 className="card-title" style={{ fontSize: '1.08rem' }}>
              <ShieldCheck size={18} color="var(--navy-600)" />
              Your Policies
            </h2>
          </div>

          {loading ? (
            <div className="policy-grid">
              {[1, 2, 3].map((idx) => (
                <div key={idx} className="policy-card">
                  <div className="row-between">
                    <div className="skeleton-block" style={{ width: '130px', height: '20px' }} />
                    <div className="skeleton-block" style={{ width: '74px', height: '22px', borderRadius: '999px' }} />
                  </div>
                  <div className="skeleton-block" style={{ width: '100%', height: '64px' }} />
                  <div className="skeleton-block" style={{ width: '70%', height: '14px' }} />
                </div>
              ))}
            </div>
          ) : policies.length === 0 ? (
            <div className="card">
              <div className="empty-state">
                <ShieldCheck size={28} />
                <h3 className="empty-state-title">No policies found</h3>
                <p className="empty-state-copy">
                  No insurance policies are currently assigned to this account.
                </p>
              </div>
            </div>
          ) : (
            <div className="policy-grid skeleton-handoff-enter">
              {policies.map((policy) => (
                <article
                  key={policy.id}
                  className="policy-card"
                  data-testid={`policy-card-${policy.policy_number}`}
                >
                  <div className="policy-card-top">
                    <div>
                      <div className="policy-number mono">{policy.policy_number}</div>
                      <div className="policy-type">{policy.policy_type} Policy</div>
                    </div>
                    <StatusBadge
                      status={policy.status}
                      data-testid={`policy-status-${policy.policy_number}`}
                    />
                  </div>

                  <div className="policy-metrics">
                    <div>
                      <div className="policy-metric-label">Coverage Limit</div>
                      <div className="policy-metric-value tabular">
                        {formatUsd(policy.coverage_limit)}
                      </div>
                    </div>
                    <div>
                      <div className="policy-metric-label">Deductible</div>
                      <div className="policy-metric-value tabular">
                        {formatUsd(policy.deductible)}
                      </div>
                    </div>
                  </div>

                  <div className="policy-dates">
                    <CalendarDays size={14} />
                    <span>
                      {policy.start_date} to {policy.end_date}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Claims Table */}
        <section className="card" aria-label="Submitted claims">
          <div className="card-header">
            <h2 className="card-title">
              <FileText size={17} color="var(--navy-600)" />
              Your Claims
            </h2>
            <SearchExpand
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search claims..."
              data-testid="dashboard-claims-search"
            />
          </div>

          {loading ? (
            <div className="card-body stack-sm">
              {[1, 2, 3].map((row) => (
                <div key={row} className="skeleton-block" style={{ width: '100%', height: '40px' }} />
              ))}
            </div>
          ) : filteredClaims.length === 0 ? (
            <div className="empty-state">
              <FileText size={28} />
              <h3 className="empty-state-title">
                {claims.length === 0 ? 'No claims submitted yet' : 'No matching claims'}
              </h3>
              <p className="empty-state-copy">
                {claims.length === 0
                  ? 'Submit your first notice of loss (FNOL) against an active policy to get started.'
                  : 'Try adjusting your search query.'}
              </p>
            </div>
          ) : (
            <div className="table-wrap skeleton-handoff-enter">
              <table className="data-table" data-testid="claims-table">
                <thead>
                  <tr>
                    <th>Claim #</th>
                    <th>Policy</th>
                    <th>Incident Date</th>
                    <th>Status</th>
                    <th className="text-right">Claimed (USD)</th>
                    <th className="text-right">Approved Payout</th>
                    <th className="text-right">Audit</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClaims.map((claim) => {
                    const isSelected = selectedClaim?.id === claim.id;
                    return (
                      <tr
                        key={claim.id}
                        className={`clickable-row ${isSelected ? 'is-selected' : ''}`}
                        data-testid={`claim-row-${claim.claim_number}`}
                        onClick={() => void openClaimAudit(claim)}
                      >
                        <td className="mono" style={{ fontWeight: 700 }}>
                          {claim.claim_number}
                        </td>
                        <td className="mono" style={{ color: 'var(--text-secondary)' }}>
                          {claim.policy.policy_number}
                        </td>
                        <td className="tabular">{claim.incident_date}</td>
                        <td>
                          <StatusBadge
                            status={claim.status}
                            data-testid={`claim-status-${claim.claim_number}`}
                          />
                        </td>
                        <td className="text-right tabular" style={{ fontWeight: 600 }}>
                          {formatUsd(claim.claimed_amount)}
                        </td>
                        <td
                          className="text-right tabular"
                          style={{ fontWeight: 700 }}
                          data-testid={`claim-payout-${claim.claim_number}`}
                        >
                          {formatUsd(claim.approved_payout)}
                        </td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              void openClaimAudit(claim);
                            }}
                            data-testid={`claim-audit-btn-${claim.claim_number}`}
                          >
                            <History size={14} />
                            {isSelected ? 'Hide' : 'History'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Collapsible Claim Detail & Audit Trail */}
        <div
          className={`collapse-container ${selectedClaim ? '' : 'is-collapsed'}`}
          style={{ marginTop: selectedClaim ? '1.25rem' : 0 }}
        >
          <div className="collapse-inner">
            {selectedClaim && (
              <section className="card" aria-label="Selected claim audit trail">
                <div className="card-header">
                  <div className="row-wrap">
                    <h3 className="card-title mono">{selectedClaim.claim_number}</h3>
                    <StatusBadge status={selectedClaim.status} />
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setSelectedClaim(null)}
                    aria-label="Close audit panel"
                  >
                    <X size={15} />
                    Close
                  </button>
                </div>
                <div className="card-body stack-md">
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    {selectedClaim.description}
                  </p>
                  {selectedClaim.rejection_reason && (
                    <div className="alert alert-error">
                      <div>
                        <strong>Rejection Reason:</strong> {selectedClaim.rejection_reason}
                      </div>
                    </div>
                  )}
                  <AuditTimeline
                    logs={auditLogs}
                    loading={auditLoading}
                    error={auditError}
                  />
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
