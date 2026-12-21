import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface PillTabOption<T extends string> {
  value: T;
  label: ReactNode;
  testId?: string;
}

interface PillGlideTabsProps<T extends string> {
  options: readonly PillTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  'data-testid'?: string;
}

/**
 * Segmented control with a spring-animated gliding background pill indicator.
 */
export function PillGlideTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  'data-testid': testId,
}: PillGlideTabsProps<T>) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false });

  useLayoutEffect(() => {
    const updatePosition = () => {
      const container = containerRef.current;
      const activeNode = itemRefs.current.get(value);
      if (!container || !activeNode) {
        setIndicator((prev) => ({ ...prev, visible: false }));
        return;
      }
      const containerRect = container.getBoundingClientRect();
      const activeRect = activeNode.getBoundingClientRect();
      setIndicator({
        left: activeRect.left - containerRect.left,
        width: activeRect.width,
        visible: true,
      });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    return () => window.removeEventListener('resize', updatePosition);
  }, [value, options]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className="pill-glide-group"
      data-testid={testId}
    >
      <span
        className="pill-glide-indicator"
        aria-hidden="true"
        style={{
          width: `${indicator.width}px`,
          transform: `translate3d(${indicator.left}px, 0, 0)`,
          opacity: indicator.visible ? 1 : 0,
        }}
      />
      {options.map((option) => {
        const isActive = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={option.testId}
            ref={(el) => {
              if (el) {
                itemRefs.current.set(option.value, el);
              } else {
                itemRefs.current.delete(option.value);
              }
            }}
            className={`pill-glide-item ${isActive ? 'is-active' : ''}`}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
