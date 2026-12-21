import { Search, X } from 'lucide-react';
import { useRef, useState } from 'react';

interface SearchExpandProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  'data-testid'?: string;
}

/**
 * Compact search icon that smoothly expands into a text input on click/focus.
 */
export function SearchExpand({
  value,
  onChange,
  placeholder = 'Search...',
  'data-testid': testId,
}: SearchExpandProps) {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const isExpanded = focused || value.length > 0;

  return (
    <div
      className={`search-expand ${isExpanded ? 'is-expanded' : ''}`}
      onClick={() => inputRef.current?.focus()}
    >
      <Search size={15} className="search-expand-icon" aria-hidden="true" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        data-testid={testId}
        className="search-expand-input"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
      />
      {value.length > 0 && (
        <button
          type="button"
          className="search-expand-clear"
          aria-label="Clear search"
          onClick={(e) => {
            e.stopPropagation();
            onChange('');
            inputRef.current?.focus();
          }}
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
