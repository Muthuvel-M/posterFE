import React from 'react';

const VARIANTS = {
  primary: 'galla-btn-primary',
  secondary: 'galla-btn-secondary',
  danger: 'galla-btn-danger',
  ghost: 'galla-btn-ghost',
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  children,
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 px-4 text-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--galla-cta,#34d399)] focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
      {...rest}
    >
      {loading && (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" aria-hidden />
      )}
      {children}
    </button>
  );
}

export default Button;
