import PageHeading from './PageHeading';
import type { ReactNode } from 'react';
import Badge from './Badge';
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
    <PageHeading
      title={title}
      description={
        <>
          {description} {loading || error ? '' : `${total} en total.`}
        </>
      }
      principal={children}
    >
      <button type="button" className="btn-secondary" disabled={loading} onClick={refresh}>
        Actualizar lista
      </button>
    </PageHeading>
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
    <article aria-label={name} className="min-w-0">
      <h2 className="sr-only">{name}</h2>
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 break-all text-gray-600">{email}</p>
        <Badge variant={active ? 'success' : 'default'}>{active ? 'Activo' : 'Inactivo'}</Badge>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-gray-500">{label}</dt>
            <dd className="break-words">{value || 'Sin registrar'}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        {actions}
      </div>
    </article>
  );
}
