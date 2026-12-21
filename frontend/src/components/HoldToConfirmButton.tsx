import { useEffect, useRef, useState, type ReactNode } from 'react';

interface HoldToConfirmButtonProps {
  onConfirm: () => void;
  durationMs?: number;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
  holdingLabel?: ReactNode;
  title?: string;
  'data-testid'?: string;
}

/**
 * Hold-to-confirm button for irreversible actions (e.g., closing a claim).
 * Progress sweeps smoothly across the button; releasing early snaps back cleanly.
 */
export function HoldToConfirmButton({
  onConfirm,
  durationMs = 750,
  disabled = false,
  className = '',
  children,
  holdingLabel,
  title,
  'data-testid': testId,
}: HoldToConfirmButtonProps) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const frameRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const firedRef = useRef(false);

  function cancelHold() {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    setHolding(false);
    setProgress(0);
    firedRef.current = false;
  }

  function startHold() {
    if (disabled || holding) return;
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startRef.current;
      const ratio = Math.min(1, elapsed / durationMs);
      setProgress(ratio);

      if (ratio >= 1 && !firedRef.current) {
        firedRef.current = true;
        cancelHold();
        onConfirm();
        return;
      }

      frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => cancelHold, []);

  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      data-testid={testId}
      className={`hold-confirm-btn ${holding ? 'is-holding' : ''} ${className}`.trim()}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          cancelHold();
        }
      }}
      onBlur={cancelHold}
    >
      <span
        className="hold-confirm-fill"
        aria-hidden="true"
        style={{
          transform: `scaleX(${progress})`,
          transition: holding ? 'none' : 'transform 0.22s ease-out',
        }}
      />
      <span className="hold-confirm-content">{holding && holdingLabel ? holdingLabel : children}</span>
    </button>
  );
}
