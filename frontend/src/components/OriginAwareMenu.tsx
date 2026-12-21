import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

interface OriginAwareMenuProps {
  trigger: (props: { isOpen: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'right' | 'left' | 'top-right';
  panelWidth?: number;
}

/**
 * Popover menu whose transform-origin dynamically anchors to the trigger button.
 */
export function OriginAwareMenu({
  trigger,
  children,
  align = 'right',
  panelWidth = 230,
}: OriginAwareMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [origin, setOrigin] = useState('top right');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen]);

  function toggle() {
    if (!isOpen) {
      if (align === 'left') setOrigin('top left');
      else if (align === 'top-right') setOrigin('bottom right');
      else setOrigin('top right');

      // Refine exact horizontal origin based on trigger center relative to panel width
      const wrapperRect = wrapperRef.current?.getBoundingClientRect();
      if (wrapperRect) {
        const triggerCenterX = wrapperRect.width / 2;
        const originX =
          align === 'left'
            ? Math.min(panelWidth - 16, Math.max(16, triggerCenterX))
            : Math.max(16, Math.min(panelWidth - 16, panelWidth - triggerCenterX));
        const originY = align === 'top-right' ? '100%' : '0%';
        setOrigin(`${originX}px ${originY}`);
      }
    }
    setIsOpen((prev) => !prev);
  }

  return (
    <div ref={wrapperRef} className="origin-menu-wrapper">
      {trigger({ isOpen, toggle })}
      <div
        ref={panelRef}
        role="menu"
        className={`origin-menu-panel align-${align} ${isOpen ? 'is-open' : ''}`}
        style={{ transformOrigin: origin, minWidth: `${panelWidth}px` }}
      >
        {children(() => setIsOpen(false))}
      </div>
    </div>
  );
}
