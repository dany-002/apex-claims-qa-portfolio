import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface CollapsibleBannerProps {
  open: boolean;
  variant: 'error' | 'success' | 'info';
  message: string;
  code?: string;
  onDismiss?: () => void;
  marginBottom?: string;
  'data-testid'?: string;
}

/**
 * Dismissible alert banner with smooth delete-collapse height transition.
 */
export function CollapsibleBanner({
  open,
  variant,
  message,
  code,
  onDismiss,
  marginBottom = '1rem',
  'data-testid': testId,
}: CollapsibleBannerProps) {
  const [rendered, setRendered] = useState(open);

  useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), 300);
    return () => window.clearTimeout(timer);
  }, [open]);

  if (!rendered && !open) return null;

  const Icon =
    variant === 'error' ? AlertCircle : variant === 'success' ? CheckCircle2 : Info;

  return (
    <div
      className={`collapse-container ${!open ? 'is-collapsed' : ''}`}
      style={{ marginBottom }}
    >
      <div className="collapse-inner">
        <div
          role={variant === 'error' ? 'alert' : 'status'}
          className={`alert alert-${variant}`}
          data-testid={testId}
        >
          <div className="alert-content">
            <Icon size={17} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              <span>{message}</span>
              {code && <span className="alert-code">{code}</span>}
            </div>
          </div>
          {onDismiss && (
            <button
              type="button"
              className="alert-dismiss"
              onClick={onDismiss}
              aria-label="Dismiss message"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
