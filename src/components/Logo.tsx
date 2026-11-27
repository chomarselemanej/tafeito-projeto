import React from 'react';

/**
 * Símbolo da TáFeito: balão de conversa com visto.
 * Usa a mesma geometria do /public/icon.svg para manter tudo consistente.
 */
export function LogoMark({
  className = 'h-9 w-9',
  tone = 'brand',
}: {
  className?: string;
  tone?: 'brand' | 'light';
}) {
  const bg = tone === 'brand' ? '#0052cc' : '#ffffff';
  const fg = tone === 'brand' ? '#ffffff' : '#0052cc';
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="TáFeito" fill="none">
      <rect width="64" height="64" rx="14" fill={bg} />
      <path
        d="M16 20a6 6 0 0 1 6-6h20a6 6 0 0 1 6 6v14a6 6 0 0 1-6 6H31l-8 8v-8h-1a6 6 0 0 1-6-6V20Z"
        stroke={fg}
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <path
        d="m24.5 27.5 5.5 5.5 10-10.5"
        stroke={fg}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Logótipo completo: símbolo + nome "TáFeito" (sem ponto final). */
export function Logo({
  variant = 'dark',
  showTagline = false,
}: {
  variant?: 'dark' | 'light';
  showTagline?: boolean;
}) {
  const isLight = variant === 'light';
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" tone={isLight ? 'light' : 'brand'} />
      <span className="flex flex-col leading-none">
        <span
          className={`text-xl font-extrabold tracking-tight sm:text-2xl ${
            isLight ? 'text-white' : 'text-[#0a1f44]'
          }`}
        >
          Tá<span className={isLight ? 'text-blue-400' : 'text-[#0052cc]'}>Feito</span>
        </span>
        {showTagline && (
          <span
            className={`mt-1 text-[10px] font-semibold tracking-wide ${
              isLight ? 'text-blue-200' : 'text-slate-500'
            }`}
          >
            Precisou? TáFeito.
          </span>
        )}
      </span>
    </span>
  );
}

export default Logo;
