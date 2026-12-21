import { ArrowRight, History } from 'lucide-react';
import type { AuditLog } from '../types';
import { formatUtcTimestamp } from '../utils/format';
import { StatusBadge } from './StatusBadge';

interface AuditTimelineProps {
  logs: AuditLog[];
  loading: boolean;
  error?: string | null;
}

export function AuditTimeline({ logs, loading, error }: AuditTimelineProps) {
  if (loading) {
    return (
      <div className="stack-sm" aria-label="Loading audit history">
        {[1, 2].map((key) => (
          <div
            key={key}
            style={{
              padding: '0.75rem',
              borderRadius: '10px',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.45rem',
            }}
          >
            <div className="skeleton-block" style={{ width: '58%', height: '16px' }} />
            <div className="skeleton-block" style={{ width: '80%', height: '12px' }} />
            <div className="skeleton-block" style={{ width: '44%', height: '12px' }} />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-error" role="alert">
        <span>{error}</span>
      </div>
    );
  }

  if (logs.length === 0) {
    return (
      <div className="empty-state" style={{ padding: '1.5rem 1rem' }}>
        <History size={22} />
        <p className="empty-state-copy">No audit entries recorded yet for this claim.</p>
      </div>
    );
  }

  return (
    <div className="audit-timeline skeleton-handoff-enter" data-testid="audit-log-list">
      {logs.map((entry) => (
        <div key={entry.id} className="audit-entry" data-testid="audit-log-entry">
          <div className="audit-entry-top">
            <div className="row-wrap" style={{ gap: '0.35rem' }}>
              {entry.old_status ? (
                <>
                  <StatusBadge status={entry.old_status} />
                  <ArrowRight size={13} color="var(--text-muted)" />
                  <StatusBadge status={entry.new_status} />
                </>
              ) : (
                <>
                  <span
                    style={{
                      fontSize: '0.71rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      letterSpacing: '0.04em',
                    }}
                  >
                    CREATED
                  </span>
                  <ArrowRight size={13} color="var(--text-muted)" />
                  <StatusBadge status={entry.new_status} />
                </>
              )}
            </div>
          </div>
          <div className="audit-entry-meta">
            <strong>{entry.changed_by_name}</strong> ({entry.changed_by_role}) ·{' '}
            {formatUtcTimestamp(entry.created_at)}
          </div>
          {entry.notes && <div className="audit-entry-notes">{entry.notes}</div>}
        </div>
      ))}
    </div>
  );
}
