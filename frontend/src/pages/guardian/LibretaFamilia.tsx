import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { familiaApi } from '../../api/endpoints';
import { PrintableReport, ReportOutcomes } from '../documents/ReportPresentation';
import {
  DEFAULT_LIBRETA_INSTITUCION,
  reportCourses,
  type IssuedReport
} from '../documents/academic-record';
import '../documents/student-record.css';
import type { DetalleFamilia } from './familia';

// DRE, UGEL, código, sección y tutor todavía se guardan en el navegador de administración:
// en blanco antes que mostrarle a la familia un dato que podría no ser el suyo.
const INSTITUCION = {
  dre: '',
  ugel: '',
  nivel: '',
  codigoModular: '',
  seccion: '',
  docente: '',
  institucion: DEFAULT_LIBRETA_INSTITUCION.institucion
};

function Libreta({ alumnoId, emisionId }: { alumnoId: number; emisionId: number }) {
  const [libreta, setLibreta] = useState<IssuedReport | null>(null),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setError('');
    setLibreta(null);
    familiaApi
      .getLibreta(alumnoId, emisionId)
      .then((r) => {
        if (active) setLibreta(r.data.data || null);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || 'No se pudo cargar la libreta');
      });
    return () => {
      active = false;
    };
  }, [alumnoId, emisionId, reload]);
  if (error)
    return (
      <div role="alert" className="card text-red-700 dark:text-red-300">
        <p>{error}</p>
        <button className="btn-secondary mt-3" onClick={() => setReload((n) => n + 1)}>
          Reintentar
        </button>
      </div>
    );
  if (!libreta)
    return (
      <p role="status" className="card">
        Cargando libreta…
      </p>
    );
  const { calculo, detalle, emitida_en } = libreta.contenido;
  return (
    <section className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">
            Libreta de {calculo.grado}, {calculo.periodo}
          </h2>
          <p className="text-sm text-gray-500">
            Versión {libreta.version}, emitida el{' '}
            {new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima' }).format(new Date(emitida_en))}
          </p>
        </div>
        <button className="btn-primary gap-2" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" /> Descargar o imprimir libreta
        </button>
        <p className="w-full text-sm text-gray-500">
          Para guardarla en tu celular, elige “Guardar como PDF” en la ventana de impresión.
        </p>
      </div>
      <div className="card">
        <ReportOutcomes calculation={calculo} />
      </div>
      <PrintableReport
        record={detalle}
        group={calculo}
        courses={reportCourses(detalle, calculo)}
        calculation={calculo}
        edition={libreta}
        institucion={INSTITUCION}
      />
    </section>
  );
}

export default function LibretaFamilia({ data }: { data: DetalleFamilia }) {
  const [elegida, setElegida] = useState(data.libretas[0]?.id);
  if (!data.libretas.length)
    return (
      <section className="card">
        <h2 className="font-semibold">Todavía no hay libreta</h2>
        <p className="mt-2 text-sm text-gray-500">
          Cuando el colegio la emita, te llegará una notificación y podrás descargarla aquí.
        </p>
      </section>
    );
  return (
    <div className="space-y-4">
      {data.libretas.length > 1 && (
        <label className="block text-sm font-medium sm:max-w-xs">
          Grado
          <select
            className="input-field mt-1"
            value={elegida}
            onChange={(e) => setElegida(Number(e.target.value))}
          >
            {data.libretas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.grado}
              </option>
            ))}
          </select>
        </label>
      )}
      <Libreta alumnoId={data.alumno.id} emisionId={elegida} />
    </div>
  );
}
