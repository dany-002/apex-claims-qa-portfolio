import { ArrowRight, CheckCircle2, Lock, Mail, Shield } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CollapsibleBanner } from '../components/CollapsibleBanner';
import { MagneticButton } from '../components/MagneticButton';
import { OriginAwareMenu } from '../components/OriginAwareMenu';
import { ThemeToggle } from '../components/ThemeToggle';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';

const DEMO_ACCOUNTS = [
  {
    label: 'Alice Johnson',
    email: 'alice@example.com',
    role: 'POLICYHOLDER',
  },
  {
    label: 'Bob Smith',
    email: 'bob@example.com',
    role: 'POLICYHOLDER',
  },
  {
    label: 'Morgan Reid',
    email: 'adjuster@apexclaims.com',
    role: 'ADJUSTER',
  },
] as const;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const user = await login(email, password);
      const target = user.role === 'ADJUSTER' ? '/adjuster' : '/dashboard';
      navigate(target, { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError({ message: err.message, code: err.code });
      } else {
        setError({ message: 'Unable to sign in. Please try again.', code: 'LOGIN_FAILED' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <section className="login-hero" aria-label="Platform overview">
        <div className="row-wrap" style={{ gap: '0.7rem' }}>
          <span
            className="brand-mark"
            style={{
              background: 'rgba(255,255,255,0.14)',
              border: '1px solid rgba(255,255,255,0.22)',
              color: '#ffffff',
            }}
          >
            <Shield size={19} strokeWidth={2.3} />
          </span>
          <span style={{ fontWeight: 700, fontSize: '1.1rem', letterSpacing: '-0.02em' }}>
            Apex Claims
          </span>
        </div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <h1 className="login-hero-title">
            Precision claims intake, automated payouts, immutable audits.
          </h1>
          <p className="login-hero-copy">
            A streamlined insurance claims platform built around strict policy validation,
            exact USD indemnity calculations, and role-governed lifecycle transitions.
          </p>

          <div className="login-feature-list">
            <div className="login-feature-item">
              <CheckCircle2 size={17} color="#93c5fd" />
              <span>Real-time active policy &amp; coverage window checks</span>
            </div>
            <div className="login-feature-item">
              <CheckCircle2 size={17} color="#93c5fd" />
              <span>Automated deductible &amp; limit payout engine (USD)</span>
            </div>
            <div className="login-feature-item">
              <CheckCircle2 size={17} color="#93c5fd" />
              <span>Tamper-proof chronological status audit trail</span>
            </div>
          </div>
        </div>

        <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.6)', position: 'relative', zIndex: 1 }}>
          Apex Claims Management Platform · MVP Release 1.0
        </div>
      </section>

      <main className="login-panel">
        <div className="login-theme-corner">
          <ThemeToggle />
        </div>

        <div className="login-card skeleton-handoff-enter">
          <div className="row-between" style={{ marginBottom: '1.5rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.45rem', letterSpacing: '-0.02em' }}>
                Sign in
              </h2>
              <p style={{ margin: '0.3rem 0 0', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Access your policyholder or adjuster workspace
              </p>
            </div>

            <OriginAwareMenu
              align="right"
              panelWidth={255}
              trigger={({ toggle }) => (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={toggle}
                  data-testid="demo-accounts-trigger"
                >
                  Test Accounts
                </button>
              )}
            >
              {(close) => (
                <div>
                  <div className="menu-header">
                    <div className="menu-header-name">Seeded QA Accounts</div>
                    <div className="menu-header-email">Password: Password123!</div>
                  </div>
                  {DEMO_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      className="origin-menu-item"
                      role="menuitem"
                      onClick={() => {
                        setEmail(acct.email);
                        setPassword('Password123!');
                        setError(null);
                        close();
                      }}
                    >
                      <span>
                        <div style={{ fontWeight: 600 }}>{acct.label}</div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                          {acct.email}
                        </div>
                      </span>
                      <span
                        className={`badge ${acct.role === 'ADJUSTER' ? 'badge-warning' : 'badge-info'}`}
                      >
                        {acct.role === 'ADJUSTER' ? 'ADJ' : 'PH'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </OriginAwareMenu>
          </div>

          <CollapsibleBanner
            open={error !== null}
            variant="error"
            message={error?.message ?? ''}
            code={error?.code}
            onDismiss={() => setError(null)}
            data-testid="login-error"
          />

          <form onSubmit={handleSubmit} className="form-stack" noValidate>
            <div className="form-group">
              <label htmlFor="login-email" className="form-label">
                Email address
              </label>
              <div style={{ position: 'relative' }}>
                <Mail
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder="alice@example.com"
                  className="form-input"
                  style={{ paddingLeft: '2.5rem' }}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="login-email"
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="login-password" className="form-label">
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock
                  size={16}
                  style={{
                    position: 'absolute',
                    left: '0.85rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)',
                    pointerEvents: 'none',
                  }}
                />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="form-input"
                  style={{ paddingLeft: '2.5rem' }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  data-testid="login-password"
                />
              </div>
            </div>

            <MagneticButton
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
              style={{ width: '100%', height: '44px', marginTop: '0.3rem' }}
              data-testid="login-submit"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              {!submitting && <ArrowRight size={16} />}
            </MagneticButton>
          </form>
        </div>
      </main>
    </div>
  );
}
