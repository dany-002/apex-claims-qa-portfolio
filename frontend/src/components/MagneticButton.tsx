import {
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from 'react';

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  strength?: number;
}

/**
 * Lightweight magnetic button that gently pulls toward the pointer on hover.
 */
export function MagneticButton({
  children,
  className = '',
  strength = 0.16,
  disabled,
  onMouseMove,
  onMouseLeave,
  style,
  ...rest
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function handleMouseMove(event: MouseEvent<HTMLButtonElement>) {
    onMouseMove?.(event);
    if (disabled) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const maxShift = 6;
    const x = Math.max(-maxShift, Math.min(maxShift, dx * strength));
    const y = Math.max(-maxShift, Math.min(maxShift, dy * strength));
    setOffset({ x, y });
  }

  function handleMouseLeave(event: MouseEvent<HTMLButtonElement>) {
    onMouseLeave?.(event);
    setOffset({ x: 0, y: 0 });
  }

  return (
    <button
      ref={ref}
      disabled={disabled}
      className={`magnetic-btn ${className}`.trim()}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        ...style,
        transform: `translate3d(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px, 0)`,
      }}
      {...rest}
    >
      <span
        className="magnetic-btn-inner"
        style={{
          transform: `translate3d(${(offset.x * 0.45).toFixed(1)}px, ${(offset.y * 0.45).toFixed(1)}px, 0)`,
        }}
      >
        {children}
      </span>
    </button>
  );
}
