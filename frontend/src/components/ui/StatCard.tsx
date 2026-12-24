import { Link } from 'react-router-dom';

interface StatCardProps {
  title: string;
  value: string | number;
  /** `alerta` para lo que pide atención, `bien` para lo que va en orden. */
  tono?: 'alerta' | 'bien';
  subtitle?: string;
  /** Pantalla con el detalle de la cifra. */
  to?: string;
}

const tonos = { alerta: 'text-primary-600 dark:text-primary-300', bien: 'text-(--app-enlace)' };

/** Una cifra de la franja de resumen. El estilo de la franja (.cifra) está en application.css. */
export default function StatCard({ title, value, tono, subtitle, to }: StatCardProps) {
  const contenido = (
    <>
      <strong className={`tabular-nums ${tono ? tonos[tono] : ''}`}>{value}</strong>
      <span>{title}</span>
      {subtitle && <span className="block text-sm">{subtitle}</span>}
    </>
  );
  return to ? (
    <Link to={to} className="cifra" aria-label={`${title}: ${value}`}>
      {contenido}
    </Link>
  ) : (
    <div className="cifra">{contenido}</div>
  );
}
