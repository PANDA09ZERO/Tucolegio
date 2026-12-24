/** Símbolo de Aulakipu: la «a» de aula hecha con cuerda y nudos. */
export function SimboloAulakipu({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <path d="M24 106V52a36 36 0 0 1 72 0V106" stroke="currentColor" strokeWidth="17" strokeLinecap="round" />
      <path d="M24 68H96" stroke="currentColor" strokeWidth="13" />
      <g className="fill-blue-400">
        <rect x="8" y="58" width="32" height="20" rx="10" />
        <rect x="80" y="58" width="32" height="20" rx="10" />
        <rect x="80" y="82" width="32" height="14" rx="7" />
      </g>
    </svg>
  );
}

export default function FuncionaConAulakipu({ className = '' }: { className?: string }) {
  return (
    <p className={`flex items-center gap-1.5 text-[0.8125rem] text-gray-500 dark:text-gray-400 ${className}`}>
      Funciona con
      <span className="flex items-center gap-1 font-(family-name:--font-display) text-sm font-bold tracking-tight text-gray-900 dark:text-gray-100">
        <SimboloAulakipu /> aulakipu
      </span>
    </p>
  );
}
