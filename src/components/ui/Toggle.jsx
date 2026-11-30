import React from 'react';

export function Toggle({
  checked = false,
  onChange,
  disabled = false,
  label,
  id,
  className = '',
}) {
  const toggleId = id || undefined;

  return (
    <label
      htmlFor={toggleId}
      className={`inline-flex items-center gap-3 cursor-pointer select-none ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      <button
        id={toggleId}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => !disabled && onChange?.(!checked)}
        className={`relative w-12 h-7 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--galla-cta,#34d399)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 ${
          checked ? 'bg-[var(--galla-cta,#34d399)]' : 'bg-zinc-700'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
      {label && <span className="text-sm font-medium text-zinc-300">{label}</span>}
    </label>
  );
}

export default Toggle;
