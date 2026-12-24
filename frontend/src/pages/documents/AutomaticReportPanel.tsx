import { KipuDatos } from '../../components/ui/kipu';
import { EsqueletoLineas } from '../../components/ui/Esqueletos';
import { Guardando } from '../../components/ui/KipuCargando';
import { useEffect, useRef, useState } from 'react';
import { libretasApi } from '../../api/endpoints';
import Modal from '../../components/ui/Modal';
import ReportRulesEditor from './ReportRulesEditor';
import { CourseResults, PrintableReport, ReportOutcomes } from './ReportPresentation';
import {
  reportCourses,
  type StudentRecord,
  type AcademicGroup,
  type ReportCourse,
  type CalculatedResponse,
  type IssuedReport
} from './academic-record';
export default function AutomaticReportPanel({
  record,
  group,
  courses,
  institucion
}: {
  record: StudentRecord;
  group: AcademicGroup;
  courses: ReportCourse[];
  institucion?: import('./academic-record').LibretaInstitucion;
}) {
  const [data, setData] = useState<CalculatedResponse | null>(null),
    [edition, setEdition] = useState<IssuedReport | null>(null);
  const [error, setError] = useState(''),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0),
    [editing, setEditing] = useState(false),
    [confirm, setConfirm] = useState(false),
    [reviewed, setReviewed] = useState(false);
  const request = useRef('');
  const generation = useRef(0);
  useEffect(() => {
    let active = true;
    generation.current++;
    request.current = '';
    setData(null);
    setEdition(null);
    setConfirm(false);
    setEditing(false);
    setError('');
    if (!group.grado_id) return;
    setLoading(true);
    libretasApi
      .calculate(record.alumno.id, group.periodo_id, group.grado_id)
      .then((r) => {
        if (active) setData(r.data.data || null);
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || 'No se pudo calcular la libreta');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      generation.current++;
    };
  }, [record, group.periodo_id, group.grado_id, revision]);
  async function choose(value: string) {
    if (!value) {
      setEdition(null);
      setError('');
      return;
    }
    const current = generation.current;
    setBusy(true);
    setError('');
    try {
      const result = await libretasApi.issued(record.alumno.id, Number(value));
      if (current === generation.current) setEdition(result.data.data || null);
    } catch (e: any) {
      if (current === generation.current)
        setError(e.response?.data?.message || 'No se pudo cargar la versión');
    } finally {
      setBusy(false);
    }
  }
  async function emit() {
    if (!data || !group.grado_id || busy || !reviewed) return;
    const current = generation.current;
    setBusy(true);
    setError('');
    if (!request.current)
      request.current =
        globalThis.crypto?.randomUUID?.() ||
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
    try {
      const response = await libretasApi.emit(
        record.alumno.id,
        group.periodo_id,
        group.grado_id,
        data.revision,
        request.current,
        data.huella
      );
      if (!response.data.data) throw new Error();
      const result = await libretasApi.issued(record.alumno.id, response.data.data.id);
      if (current !== generation.current) return;
      setEdition(result.data.data || null);
      setConfirm(false);
      const fresh = await libretasApi.calculate(record.alumno.id, group.periodo_id, group.grado_id);
      if (current === generation.current) {
        setData(fresh.data.data || null);
        request.current = '';
      }
    } catch (e: any) {
      if (current === generation.current)
        setError(
          e.response?.data?.message || 'No se pudo emitir la libreta. Puedes reintentar sin duplicarla.'
        );
    } finally {
      setBusy(false);
    }
  }
  const selectedRecord = edition?.contenido.detalle || data?.detalle || record;
  const selectedCalculation = edition?.contenido.calculo || data?.calculo;
  const selectedCourses = data || edition ? reportCourses(selectedRecord, group) : courses;
  const enNudos =
    selectedCalculation?.reglas.escala === 'literal'
      ? []
      : (selectedCalculation?.cursos || [])
          .filter((c) => c.valor != null && Number.isFinite(Number(c.valor)))
          .map((c) => ({ valor: Number(c.valor), texto: c.nombre }));
  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {group.grado_id && (
            <button
              type="button"
              className="btn-secondary"
              disabled={busy || loading}
              onClick={() => setEditing(true)}
            >
              Configurar reglas
            </button>
          )}
          <button
            type="button"
            className="btn-primary"
            disabled={busy || loading || !courses.length || (!!group.grado_id && !data)}
            onClick={() => window.print()}
          >
            Imprimir libreta seleccionada
          </button>
          {data && (
            <button
              type="button"
              className="btn-secondary"
              disabled={busy || loading || !data.guardado || !data.cerrado || !data.calculo.listo}
              onClick={() => {
                setReviewed(false);
                setConfirm(true);
              }}
            >
              Emitir versión definitiva
            </button>
          )}
        </div>
        {loading && (
          <EsqueletoLineas texto="Calculando la libreta" />
        )}
        {error && (
          <div role="alert" className="aviso aviso-rojo">
            {error}
            <button
              type="button"
              className="btn-secondary ml-2"
              disabled={busy}
              onClick={() => setRevision((n) => n + 1)}
            >
              Actualizar cálculo
            </button>
          </div>
        )}
        {!group.grado_id && (
          <p className="text-gray-500">
            Se puede imprimir el detalle histórico; la nota final requiere un grado atribuible.
          </p>
        )}
        {data && (
          <>
            <p className="text-gray-500">
              {!data.guardado
                ? 'Configuración inicial sin confirmar. Guarda las reglas antes de emitir.'
                : data.cerrado
                  ? 'Reglas cerradas. La emisión definitiva requiere todas las notas completas.'
                  : 'Revisión abierta. Puedes imprimir una libreta preliminar.'}
            </p>
            <p className="text-gray-500">
              Prácticas {data.configuracion.pesos.practica} %, trabajos {data.configuracion.pesos.trabajo} %, exámenes{' '}
              {data.configuracion.pesos.examen} %. Mínimo aprobatorio: {data.configuracion.minima}.{' '}
              Redondeo final: {data.configuracion.decimales} decimales.
            </p>
            <label className="block max-w-xl font-semibold">
              Versión para consultar e imprimir
              <select
                className="input-field mt-1"
                value={edition?.id || ''}
                disabled={busy}
                onChange={(e) => void choose(e.target.value)}
              >
                <option value="">Preliminar actual</option>
                {data.emisiones.map((item) => (
                  <option key={item.id} value={item.id}>
                    Definitiva {item.version}, del{' '}
                    {new Date(item.created_at).toLocaleString('es-PE', { timeZone: 'America/Lima' })}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      {selectedCalculation && (
        <>
          <h3 className="text-lg font-bold">
            {edition
              ? `Versión definitiva ${edition.version}, ya no cambia`
              : 'Cálculo preliminar actual'}
          </h3>
          <div className="con-kipu">
            {enNudos.length > 0 && (
              <section
                className="panel-kipu"
                aria-label={edition ? 'Libreta definitiva en nudos' : 'Libreta preliminar en nudos'}
              >
                <KipuDatos dibujar datos={enNudos} />
              </section>
            )}
            <ReportOutcomes calculation={selectedCalculation} />
          </div>
        </>
      )}
      {edition && (
        <details className="card">
          <summary className="cursor-pointer font-semibold">
            Notas guardadas en la versión {edition.version}
          </summary>
          <div className="mt-3 space-y-3">
            {selectedCourses.map((course) => (
              <CourseResults key={course.id} course={course} />
            ))}
          </div>
        </details>
      )}
      <h3 className="text-lg font-bold">Notas actuales registradas</h3>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {(data ? reportCourses(data.detalle, group) : courses).map((course) => (
          <CourseResults key={course.id} course={course} />
        ))}
      </div>
      {(!group.grado_id || data) && !loading && (
        <PrintableReport
          record={selectedRecord}
          group={group}
          courses={selectedCourses}
          calculation={selectedCalculation}
          edition={edition || undefined}
          institucion={institucion}
        />
      )}
      {editing && group.grado_id && (
        <ReportRulesEditor
          period={group.periodo_id}
          grade={group.grado_id}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setRevision((n) => n + 1);
          }}
        />
      )}
      <Modal
        isOpen={confirm}
        onClose={() => {
          if (!busy) setConfirm(false);
        }}
        title="Emitir libreta definitiva"
      >
        <div className="space-y-4">
          <p>
            Se guardará una nueva versión de la libreta de {record.alumno.nombre} {record.alumno.apellido},{' '}
            {group.grado}, periodo {group.periodo}. Las versiones anteriores se conservan.
          </p>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={reviewed}
              disabled={busy}
              onChange={(e) => setReviewed(e.target.checked)}
            />
            <span>He revisado las notas, escalas y reglas de esta libreta.</span>
          </label>
          {error && (
            <p role="alert" className="aviso aviso-rojo">
              {error}
            </p>
          )}
          <div className="form-actions">
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => setConfirm(false)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={busy || !reviewed}
              onClick={() => void emit()}
            >
              {busy ? <Guardando texto="Emitiendo…" /> : 'Confirmar emisión'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
