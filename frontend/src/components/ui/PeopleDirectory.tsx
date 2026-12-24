import type { ReactNode } from 'react';
import { Users, RefreshCw } from 'lucide-react';
import Badge from './Badge';
import './people-directory.css';
export function DirectoryHeader({
  title,
  description,
  total,
  loading,
  error,
  refresh,
  children
}: {
  title: string;
  description: string;
  total: number;
  loading: boolean;
  error: string;
  refresh: () => void;
  children: ReactNode;
}) {
  return (
    <header className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary gap-2" disabled={loading} onClick={refresh}>
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
            Actualizar lista
          </button>
          {children}
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
        <span className="rounded-xl bg-primary-50 p-3 text-primary-600 dark:bg-gray-800">
          <Users aria-hidden="true" className="h-5 w-5" />
        </span>
        <div>
          <p className="text-lg font-bold">{loading || error ? '—' : total}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Resultados de la consulta · todos los periodos
          </p>
        </div>
      </div>
    </header>
  );
}
export function PersonCard({
  name,
  email,
  active,
  fields,
  actions
}: {
  name: string;
  email: string;
  active?: boolean | number;
  fields: Array<[string, string | undefined | null]>;
  actions: ReactNode;
}) {
  return (
    <article
      aria-label={name}
      className="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 font-semibold text-primary-700 dark:bg-gray-800"
        >
          {name
            .split(' ')
            .filter(Boolean)
            .slice(0, 2)
            .map((n) => n[0])
            .join('')}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-semibold">{name}</h2>
          <p className="mt-1 break-all text-sm text-gray-500 dark:text-gray-400">{email}</p>
        </div>
        <Badge variant={active ? 'success' : 'danger'}>{active ? 'Activo' : 'Inactivo'}</Badge>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-gray-500 dark:text-gray-400">{label}</dt>
            <dd className="mt-1 break-words text-sm">{value || 'Sin registrar'}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-gray-100 pt-3 dark:border-gray-700">
        {actions}
      </div>
    </article>
  );
}
