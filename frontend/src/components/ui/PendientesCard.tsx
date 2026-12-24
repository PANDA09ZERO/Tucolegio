import { EsqueletoLineas } from './Esqueletos';
import { useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga } from './KipuCargando';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { tareasApi, type Pendiente } from '../../api/endpoints';

/** Lo que falta hacer, según el rol. Se calcula en el servidor: al resolverse, sale de la lista. */
export default function PendientesCard() {
  const [lista, setLista] = useState<Pendiente[] | null>(null);
  const [error, setError] = useState(false);
  const [todas, setTodas] = useState(false);
  const cargar = useCallback(() => {
    setError(false);
    tareasApi
      .pendientes()
      .then((r) => setLista(r.data.data || []))
      .catch(() => setError(true));
  }, []);
  useEffect(cargar, [cargar]);
  useActualizar(cargar);
  const visibles = todas ? lista : lista?.slice(0, 5);
  return (
    <section className="card" aria-labelledby="pendientes-titulo">
      <h2 id="pendientes-titulo">
        Tus pendientes
      </h2>
      {error ? (
        <ErrorCarga dentro detalle="No se pudieron cargar tus pendientes." onReintentar={cargar} />
      ) : !lista ? (
        <EsqueletoLineas texto="Cargando tus pendientes" />
      ) : !lista.length ? (
        <p className="mt-2 text-gray-500">No tienes nada pendiente.</p>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-gray-200 dark:divide-gray-700">
            {visibles!.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <div className="min-w-0">
                  <p className="break-words font-medium text-gray-900 dark:text-gray-100">{p.titulo}</p>
                  <p className="text-gray-500">{p.detalle}</p>
                </div>
                <Link
                  to={p.link}
                  className="btn-secondary shrink-0"
                  aria-label={`${p.accion}: ${p.titulo}, ${p.detalle}`}
                >
                  {p.accion}
                </Link>
              </li>
            ))}
          </ul>
          {lista.length > 5 && (
            <button
              type="button"
              className="btn-secondary mt-2"
              aria-expanded={todas}
              onClick={() => setTodas((v) => !v)}
            >
              {todas ? 'Ver menos' : `Ver los ${lista.length} pendientes`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
