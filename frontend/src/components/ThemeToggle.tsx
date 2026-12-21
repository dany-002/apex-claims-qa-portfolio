import { Moon, Sun } from 'lucide-react';
import { useRef, useState, type MouseEvent } from 'react';
import { useTheme } from '../context/ThemeContext';

export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const [squashing, setSquashing] = useState(false);
  const timerRef = useRef<number | null>(null);

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const originX = event.clientX || rect.left + rect.width / 2;
    const originY = event.clientY || rect.top + rect.height / 2;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setSquashing(false);
    // Restart squash keyframe cleanly on rapid toggles
    requestAnimationFrame(() => {
      setSquashing(true);
      timerRef.current = window.setTimeout(() => setSquashing(false), 380);
    });

    toggleTheme({ x: originX, y: originY });
  }

  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      className={`toggle-squash-btn ${squashing ? 'is-squashing' : ''}`}
      onClick={handleClick}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
      data-testid="theme-toggle"
    >
      <span className="toggle-squash-track" aria-hidden="true">
        <span className="toggle-squash-thumb">
          {isDark ? (
            <Moon size={9} strokeWidth={2.4} color="#0b2149" />
          ) : (
            <Sun size={9} strokeWidth={2.4} color="#0b2149" />
          )}
        </span>
      </span>
      <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
        {isDark ? 'Dark' : 'Light'}
      </span>
    </button>
  );
}
