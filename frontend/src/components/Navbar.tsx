import {
  ClipboardCheck,
  FilePlus2,
  LayoutDashboard,
  LogOut,
  Shield,
  User as UserIcon,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/format';
import { OriginAwareMenu } from './OriginAwareMenu';
import { PillGlideTabs, type PillTabOption } from './PillGlideTabs';
import { ThemeToggle } from './ThemeToggle';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) return null;

  const isPolicyholder = user.role === 'POLICYHOLDER';
  const homePath = isPolicyholder ? '/dashboard' : '/adjuster';

  const navOptions: PillTabOption<string>[] = isPolicyholder
    ? [
        {
          value: '/dashboard',
          label: (
            <>
              <LayoutDashboard size={14} />
              Dashboard
            </>
          ),
          testId: 'nav-dashboard',
        },
        {
          value: '/claims/new',
          label: (
            <>
              <FilePlus2 size={14} />
              New Claim
            </>
          ),
          testId: 'nav-new-claim',
        },
      ]
    : [
        {
          value: '/adjuster',
          label: (
            <>
              <ClipboardCheck size={14} />
              Review Workbench
            </>
          ),
          testId: 'nav-adjuster',
        },
      ];

  const activePath =
    navOptions.find((opt) => location.pathname.startsWith(opt.value))?.value ?? homePath;

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="navbar-left">
          <Link to={homePath} className="brand" aria-label="Apex Claims Home">
            <span className="brand-mark">
              <Shield size={18} strokeWidth={2.3} />
            </span>
            <span className="brand-text">Apex Claims</span>
          </Link>

          <PillGlideTabs
            options={navOptions}
            value={activePath}
            onChange={(path) => navigate(path)}
            ariaLabel="Primary navigation"
          />
        </div>

        <div className="navbar-right">
          <ThemeToggle />

          <OriginAwareMenu
            align="right"
            panelWidth={240}
            trigger={({ toggle }) => (
              <button
                type="button"
                className="avatar-btn"
                onClick={toggle}
                aria-label="Open account menu"
                data-testid="user-menu-trigger"
              >
                <span className="avatar-circle">{getInitials(user.full_name)}</span>
                <span className="avatar-label">{user.full_name.split(' ')[0]}</span>
              </button>
            )}
          >
            {(close) => (
              <div>
                <div className="menu-header">
                  <div className="menu-header-name">{user.full_name}</div>
                  <div className="menu-header-email">{user.email}</div>
                  <div style={{ marginTop: '0.45rem' }}>
                    <span className="badge badge-info">{user.role}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="origin-menu-item"
                  role="menuitem"
                  onClick={() => {
                    close();
                    navigate(homePath);
                  }}
                >
                  <span>Workspace Home</span>
                  <UserIcon size={14} />
                </button>
                <button
                  type="button"
                  className="origin-menu-item is-danger"
                  role="menuitem"
                  onClick={() => {
                    close();
                    handleLogout();
                  }}
                >
                  <span>Sign Out</span>
                  <LogOut size={14} />
                </button>
              </div>
            )}
          </OriginAwareMenu>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleLogout}
            data-testid="nav-logout"
          >
            <LogOut size={14} />
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
