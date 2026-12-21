import {
  CheckCircle2,
  ClipboardList,
  History,
  Lock,
  MoreHorizontal,
  Play,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AuditTimeline } from '../components/AuditTimeline';
import { CollapsibleBanner } from '../components/CollapsibleBanner';
import { HoldToConfirmButton } from '../components/HoldToConfirmButton';
import { Navbar } from '../components/Navbar';
import { OriginAwareMenu } from '../components/OriginAwareMenu';
import { PillGlideTabs, type PillTabOption } from '../components/PillGlideTabs';
import { SearchExpand } from '../components/SearchExpand';
import { StatusBadge } from '../components/StatusBadge';
import { ApiError, api } from '../services/api';
import type { AuditLog, Claim, ClaimStatus } from '../types';
import { formatUsd } from '../utils/format';

type StatusFilter = 'ALL' | ClaimStatus;

const ALL_STATUSES: ClaimStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'CLOSED',
];

const STATUS_FILTER_OPTIONS: PillTabOption<StatusFilter>[] = [
  { value: 'ALL', label: 'All', testId: 'filter-ALL' },
  { value: 'SUBMITTED', label: 'Submitted', testId: 'filter-SUBMITTED' },
  { value: 'UNDER_REVIEW', label: 'In Review', testId: 'filter-UNDER_REVIEW' },
  { value: 'APPROVED', label: 'Approved', testId: 'filter-APPROVED' },
  { value: 'REJECTED', label: 'Rejected', testId: 'filter-REJECTED' },
  { value: 'CLOSED', label: 'Closed', testId: 'filter-CLOSED' },
];

export function AdjusterReviewPage() {
  const [allClaims, setAllClaims] = useState<Claim[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedClaimId, setSelectedClaimId] = useState<number | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const [collapsingRowId, setCollapsingRowId] = useState<number | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<{ message: string; code?: string } | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const fetchClaims = useCallback(async (filter: StatusFilter) => {
    setLoading(true);
    setActionError(null);
    try {
      const [queueData, unfilteredData] = await Promise.all([
        api.getClaims(filter === 'ALL' ? undefined : filter),
        filter === 'ALL' ? Promise.resolve(null) : api.getClaims(),
      ]);
      setClaims(queueData);
      setAllClaims(unfilteredData ?? queueData);
      setSelectedClaimId((current) => {
        if (current && queueData.some((c) => c.id === current)) return current;
        return queueData[0]?.id ?? null;
      });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError({ message: err.message, code: err.code });
      } else {
        setActionError({ message: 'Unable to load claims queue.' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchClaims(statusFilter);
  }, [fetchClaims, statusFilter]);

  const selectedClaim = useMemo(
    () =>
      claims.find((c) => c.id === selectedClaimId) ??
      allClaims.find((c) => c.id === selectedClaimId) ??
      null,
    [allClaims, claims, selectedClaimId]
  );

  const fetchAudit = useCallback(async (claimId: number) => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const logs = await api.getAuditLogs(claimId);
      setAuditLogs(logs);
    } catch (err: unknown) {
      setAuditError(err instanceof ApiError ? err.message : 'Failed to load audit trail.');
    } finally {
      setAuditLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClaimId === null) {
      setAuditLogs([]);
      return;
    }
    setShowRejectForm(false);
    setRejectionReason('');
    void fetchAudit(selectedClaimId);
  }, [fetchAudit, selectedClaimId]);

  const visibleClaims = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return claims;
    return claims.filter(
      (claim) =>
        claim.claim_number.toLowerCase().includes(q) ||
        claim.policy.policy_number.toLowerCase().includes(q) ||
        claim.policyholder.full_name.toLowerCase().includes(q) ||
        claim.policyholder.email.toLowerCase().includes(q) ||
        claim.description.toLowerCase().includes(q)
    );
  }, [claims, searchQuery]);

  async function executeTransition(
    claim: Claim,
    targetStatus: ClaimStatus,
    reason?: string
  ) {
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const updated = await api.updateClaimStatus(claim.id, {
        status: targetStatus,
        ...(reason !== undefined ? { rejection_reason: reason } : {}),
      });

      setAllClaims((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      setShowRejectForm(false);
      setRejectionReason('');

      const payoutNote =
        targetStatus === 'APPROVED' ? ` Approved payout: ${formatUsd(updated.approved_payout)}.` : '';
      setActionSuccess(
        `Claim ${updated.claim_number} moved to ${updated.status}.${payoutNote}`
      );

      // Refresh audit logs for the transitioned claim
      void fetchAudit(updated.id);

      // If filtering by a specific status and this claim no longer matches, animate delete collapse
      if (statusFilter !== 'ALL' && updated.status !== statusFilter) {
        setCollapsingRowId(updated.id);
        window.setTimeout(() => {
          setClaims((prev) => {
            const next = prev.filter((c) => c.id !== updated.id);
            setSelectedClaimId(next[0]?.id ?? updated.id);
            return next;
          });
          setCollapsingRowId(null);
        }, 280);
      } else {
        setClaims((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setActionError({ message: err.message, code: err.code });
      } else {
        setActionError({ message: 'Failed to update claim status.' });
      }
    } finally {
      setActionBusy(false);
    }
  }

  // KPI metrics from full queue
  const submittedCount = allClaims.filter((c) => c.status === 'SUBMITTED').length;
  const underReviewCount = allClaims.filter((c) => c.status === 'UNDER_REVIEW').length;
  const approvedTotal = allClaims.reduce((sum, c) => sum + c.approved_payout, 0);

  return (
    <div className="app-shell">
      <Navbar />

      <main className="page-container">
        <div className="page-header">
          <div>
            <h1 className="page-title">Adjuster Review Workbench</h1>
            <p className="page-subtitle">
              Inspect FNOL claims across all policyholders, verify payouts, and govern lifecycle
              transitions.
            </p>
          </div>
        </div>

        {/* Summary KPIs */}
        <section className="kpi-grid" aria-label="Queue metrics">
          <div className="kpi-card">
            <span className="kpi-label">Total Claims</span>
            <span className="kpi-value tabular">{allClaims.length}</span>
            <span className="kpi-hint">Across all policyholders</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Submitted</span>
            <span className="kpi-value tabular">{submittedCount}</span>
            <span className="kpi-hint">Awaiting initial review</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Under Review</span>
            <span className="kpi-value tabular">{underReviewCount}</span>
            <span className="kpi-hint">Pending decision</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Approved Payouts</span>
            <span className="kpi-value tabular">{formatUsd(approvedTotal)}</span>
            <span className="kpi-hint">Total USD committed</span>
          </div>
        </section>

        {/* Filter & Search Toolbar */}
        <div
          className="row-between"
          style={{ marginBottom: '1.15rem', gap: '0.85rem' }}
        >
          <div className="filter-scroll">
            <PillGlideTabs
              options={STATUS_FILTER_OPTIONS}
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              ariaLabel="Filter claims by status"
              data-testid="workbench-status-filter"
            />
          </div>

          <SearchExpand
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search queue..."
            data-testid="workbench-search"
          />
        </div>

        <CollapsibleBanner
          open={actionSuccess !== null}
          variant="success"
          message={actionSuccess ?? ''}
          onDismiss={() => setActionSuccess(null)}
          data-testid="adjuster-action-success"
        />

        <CollapsibleBanner
          open={actionError !== null}
          variant="error"
          message={actionError?.message ?? ''}
          code={actionError?.code}
          onDismiss={() => setActionError(null)}
          data-testid="adjuster-action-error"
        />

        <div className="workbench-layout">
          {/* Claims Queue Table */}
          <section className="card" aria-label="Claims queue">
            <div className="card-header">
              <h2 className="card-title">
                <ClipboardList size={17} color="var(--navy-600)" />
                Claims Queue ({visibleClaims.length})
              </h2>
            </div>

            {loading ? (
              <div className="card-body stack-sm">
                {[1, 2, 3, 4].map((row) => (
                  <div
                    key={row}
                    className="skeleton-block"
                    style={{ width: '100%', height: '42px' }}
                  />
                ))}
              </div>
            ) : visibleClaims.length === 0 ? (
              <div className="empty-state">
                <ClipboardList size={28} />
                <h3 className="empty-state-title">No claims in this view</h3>
                <p className="empty-state-copy">
                  Switch the status filter or clear your search query to inspect other claims.
                </p>
              </div>
            ) : (
              <div className="table-wrap skeleton-handoff-enter">
                <table className="data-table" data-testid="workbench-table">
                  <thead>
                    <tr>
                      <th>Claim #</th>
                      <th>Policyholder</th>
                      <th>Status</th>
                      <th className="text-right">Claimed</th>
                      <th className="text-right">Payout</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleClaims.map((claim) => {
                      const isSelected = selectedClaim?.id === claim.id;
                      const isCollapsing = collapsingRowId === claim.id;
                      return (
                        <tr
                          key={claim.id}
                          className={`clickable-row ${isSelected ? 'is-selected' : ''} ${
                            isCollapsing ? 'row-collapsing' : ''
                          }`}
                          data-testid={`workbench-row-${claim.claim_number}`}
                          onClick={() => setSelectedClaimId(claim.id)}
                        >
                          <td>
                            <div className="row-cell-wrap">
                              <div className="mono" style={{ fontWeight: 700 }}>
                                {claim.claim_number}
                              </div>
                              <div
                                className="mono"
                                style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}
                              >
                                {claim.policy.policy_number}
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="row-cell-wrap">
                              <div style={{ fontWeight: 500 }}>
                                {claim.policyholder.full_name}
                              </div>
                              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                                {claim.policyholder.email}
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="row-cell-wrap">
                              <StatusBadge
                                status={claim.status}
                                data-testid={`claim-status-${claim.claim_number}`}
                              />
                            </div>
                          </td>
                          <td className="text-right tabular">
                            <div className="row-cell-wrap" style={{ fontWeight: 600 }}>
                              {formatUsd(claim.claimed_amount)}
                            </div>
                          </td>
                          <td
                            className="text-right tabular"
                            data-testid={`claim-payout-${claim.claim_number}`}
                          >
                            <div className="row-cell-wrap" style={{ fontWeight: 700 }}>
                              {formatUsd(claim.approved_payout)}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Right Review & Audit Panel */}
          <aside className="card detail-panel" aria-label="Claim review panel">
            {!selectedClaim ? (
              <div className="empty-state" style={{ padding: '3.2rem 1.5rem' }}>
                <ClipboardList size={30} />
                <h3 className="empty-state-title">Select a claim to review</h3>
                <p className="empty-state-copy">
                  Click any row in the queue to inspect policy details, payout calculation,
                  status actions, and audit history.
                </p>
              </div>
            ) : (
              <>
                <div className="card-header">
                  <div>
                    <div className="row-wrap">
                      <h2 className="card-title mono">{selectedClaim.claim_number}</h2>
                      <StatusBadge status={selectedClaim.status} />
                    </div>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        color: 'var(--text-muted)',
                        marginTop: '0.2rem',
                      }}
                    >
                      {selectedClaim.policyholder.full_name} · {selectedClaim.policy.policy_number}{' '}
                      ({selectedClaim.policy.policy_type})
                    </div>
                  </div>

                  {/* Origin-aware menu to attempt any status directly (demonstrates BR-04 409 errors) */}
                  <OriginAwareMenu
                    align="right"
                    panelWidth={225}
                    trigger={({ toggle }) => (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={toggle}
                        aria-label="More status transitions"
                        title="Attempt any status transition (API validates BR-04)"
                        data-testid="more-transitions-trigger"
                      >
                        <MoreHorizontal size={16} />
                      </button>
                    )}
                  >
                    {(close) => (
                      <div>
                        <div className="menu-header">
                          <div className="menu-header-name">Transition Status</div>
                          <div className="menu-header-email">Server enforces BR-04 rules</div>
                        </div>
                        {ALL_STATUSES.map((status) => (
                          <button
                            key={status}
                            type="button"
                            className="origin-menu-item"
                            role="menuitem"
                            disabled={actionBusy}
                            data-testid={`menu-transition-${status}`}
                            onClick={() => {
                              close();
                              if (status === 'REJECTED') {
                                setShowRejectForm(true);
                                return;
                              }
                              void executeTransition(selectedClaim, status);
                            }}
                          >
                            <span>Set {status.replace('_', ' ')}</span>
                            <StatusBadge status={status} />
                          </button>
                        ))}
                      </div>
                    )}
                  </OriginAwareMenu>
                </div>

                <div className="card-body stack-md skeleton-handoff-enter" key={selectedClaim.id}>
                  <div className="detail-grid">
                    <div className="detail-box">
                      <div className="detail-label">Claimed Amount</div>
                      <div className="detail-value tabular">
                        {formatUsd(selectedClaim.claimed_amount)}
                      </div>
                    </div>
                    <div className="detail-box">
                      <div className="detail-label">
                        {selectedClaim.status === 'APPROVED' || selectedClaim.status === 'CLOSED'
                          ? 'Approved Payout'
                          : 'Calculated Preview'}
                      </div>
                      <div className="detail-value tabular">
                        {formatUsd(
                          selectedClaim.status === 'APPROVED' || selectedClaim.status === 'CLOSED'
                            ? selectedClaim.approved_payout
                            : selectedClaim.calculated_payout_preview
                        )}
                      </div>
                    </div>
                    <div className="detail-box">
                      <div className="detail-label">Policy Limit</div>
                      <div className="detail-value tabular">
                        {formatUsd(selectedClaim.policy.coverage_limit)}
                      </div>
                    </div>
                    <div className="detail-box">
                      <div className="detail-label">Deductible</div>
                      <div className="detail-value tabular">
                        {formatUsd(selectedClaim.policy.deductible)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="detail-label" style={{ marginBottom: '0.28rem' }}>
                      Incident ({selectedClaim.incident_date})
                    </div>
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.86rem',
                        color: 'var(--text-secondary)',
                        lineHeight: 1.5,
                      }}
                    >
                      {selectedClaim.description}
                    </p>
                  </div>

                  {selectedClaim.rejection_reason && (
                    <div className="alert alert-error" style={{ padding: '0.7rem 0.85rem' }}>
                      <div>
                        <strong>Rejection Reason:</strong> {selectedClaim.rejection_reason}
                      </div>
                    </div>
                  )}

                  {/* Contextual State Machine Actions (BR-04) */}
                  <div className="divider" />
                  <div className="stack-sm">
                    <div className="detail-label">Lifecycle Actions</div>

                    <div className="row-wrap">
                      {selectedClaim.status === 'SUBMITTED' && (
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={actionBusy}
                          onClick={() => void executeTransition(selectedClaim, 'UNDER_REVIEW')}
                          data-testid="action-start-review"
                        >
                          <Play size={14} />
                          Start Review
                        </button>
                      )}

                      {selectedClaim.status === 'UNDER_REVIEW' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-success"
                            disabled={actionBusy}
                            onClick={() => void executeTransition(selectedClaim, 'APPROVED')}
                            data-testid="action-approve"
                          >
                            <CheckCircle2 size={15} />
                            Approve ({formatUsd(selectedClaim.calculated_payout_preview)})
                          </button>

                          <button
                            type="button"
                            className="btn btn-danger-outline"
                            disabled={actionBusy}
                            onClick={() => setShowRejectForm((prev) => !prev)}
                            data-testid="action-reject"
                          >
                            <XCircle size={15} />
                            Reject
                          </button>
                        </>
                      )}

                      {(selectedClaim.status === 'APPROVED' ||
                        selectedClaim.status === 'REJECTED') && (
                        <HoldToConfirmButton
                          className="btn btn-primary"
                          durationMs={750}
                          disabled={actionBusy}
                          onConfirm={() => void executeTransition(selectedClaim, 'CLOSED')}
                          holdingLabel={
                            <>
                              <Lock size={14} />
                              Keep holding to close...
                            </>
                          }
                          title="Hold for 0.75s to finalize and close (terminal state)"
                          data-testid="action-close"
                        >
                          <Lock size={14} />
                          Hold to Close Claim
                        </HoldToConfirmButton>
                      )}

                      {selectedClaim.status === 'CLOSED' && (
                        <span className="form-hint">
                          This claim is in a terminal <strong>CLOSED</strong> state and cannot be
                          modified.
                        </span>
                      )}
                    </div>

                    {/* Delete-collapse inline rejection reason form (BR-05) */}
                    <div
                      className={`collapse-container ${showRejectForm ? '' : 'is-collapsed'}`}
                    >
                      <div className="collapse-inner">
                        <div
                          style={{
                            marginTop: '0.5rem',
                            padding: '0.9rem',
                            borderRadius: '10px',
                            background: 'var(--bg-subtle)',
                            border: '1px solid var(--border)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.65rem',
                          }}
                        >
                          <label htmlFor="reject-reason-input" className="form-label">
                            Rejection Reason (minimum 10 characters)
                          </label>
                          <textarea
                            id="reject-reason-input"
                            className="form-textarea"
                            style={{ minHeight: '78px' }}
                            placeholder="Explain why this claim is being rejected..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            data-testid="reject-reason-input"
                          />
                          <div className="row-between">
                            <span className="form-hint tabular">
                              {rejectionReason.trim().length} / 10 min chars
                            </span>
                            <div className="row-wrap">
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => {
                                  setShowRejectForm(false);
                                  setRejectionReason('');
                                }}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                disabled={actionBusy}
                                onClick={() =>
                                  void executeTransition(
                                    selectedClaim,
                                    'REJECTED',
                                    rejectionReason
                                  )
                                }
                                data-testid="confirm-reject-btn"
                              >
                                Confirm Reject
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Audit Trail */}
                  <div className="divider" />
                  <div className="stack-sm">
                    <h3 className="card-title" style={{ fontSize: '0.92rem' }}>
                      <History size={15} color="var(--navy-600)" />
                      Audit History
                    </h3>
                    <AuditTimeline
                      logs={auditLogs}
                      loading={auditLoading}
                      error={auditError}
                    />
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>
      </main>
    </div>
  );
}
