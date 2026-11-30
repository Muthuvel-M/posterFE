import React from 'react';

export function Field({
  label,
  hint,
  error,
  id,
  className = '',
  inputClassName = '',
  as = 'input',
  children,
  ...inputProps
}) {
  const inputId = id || inputProps.name || undefined;
  const Comp = as;

  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      {label && (
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
          {label}
        </span>
      )}
      {children || (
        <Comp
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? `${inputId}-error` : undefined}
          className={`w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#151518] border text-base text-white placeholder-zinc-600 focus:outline-none galla-ring transition-colors ${
            error ? 'border-rose-500/60' : 'border-zinc-800'
          } ${inputClassName}`}
          {...inputProps}
        />
      )}
      {hint && !error && (
        <span className="text-[11px] text-zinc-500 font-medium pl-1">{hint}</span>
      )}
      {error && (
        <span id={`${inputId}-error`} className="text-[11px] font-bold galla-text-danger pl-1" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}

export default Field;
