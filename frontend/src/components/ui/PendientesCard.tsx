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
  const visibles = todas ? lista : lista?.slice(0, 5);
  return (
    <section className="card" aria-labelledby="pendientes-titulo">
      <h2 id="pendientes-titulo" className="font-semibold">
        Tus pendientes
      </h2>
      {error ? (
        <p role="alert" className="mt-3 text-red-700 dark:text-red-300">
          No se pudieron cargar tus pendientes.
          <button type="button" className="btn-secondary ml-3" onClick={cargar}>
            Reintentar
          </button>
        </p>
      ) : !lista ? (
        <p role="status" className="mt-3 text-sm text-gray-500">
          Cargando tus pendientes…
        </p>
      ) : !lista.length ? (
        <p className="mt-3 text-sm text-gray-500">No tienes nada pendiente.</p>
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
                  <p className="text-sm text-gray-600 dark:text-gray-300">{p.detalle}</p>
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
