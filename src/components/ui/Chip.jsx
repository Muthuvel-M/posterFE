import React from 'react';

export function Chip({
  selected = false,
  onClick,
  children,
  className = '',
  disabled = false,
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      aria-pressed={selected}
      className={`inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-full text-sm font-bold border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--galla-cta,#34d399)] disabled:opacity-40 disabled:cursor-not-allowed ${
        selected
          ? 'galla-chip-active'
          : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export default Chip;
