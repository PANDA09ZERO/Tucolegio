import { useEffect, useState, type FormEvent } from 'react';
import Modal from '../../components/ui/Modal';
import { libretasApi } from '../../api/endpoints';
import type { LibretaPolicy, RulesResponse } from './academic-record';
const labels = { practica: 'Prácticas', trabajo: 'Trabajos y proyectos', examen: 'Exámenes' };
export default function ReportRulesEditor({
  period,
  grade,
  onClose,
  onSaved
}: {
  period: number;
  grade: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [data, setData] = useState<RulesResponse | null>(null),
    [policy, setPolicy] = useState<LibretaPolicy | null>(null);
  const [error, setError] = useState(''),
    [saving, setSaving] = useState(false),
    [reload, setReload] = useState(0),
    [close, setClose] = useState(false);
  useEffect(() => {
    let active = true;
    setError('');
    libretasApi
      .getRules(period, grade)
      .then((r) => {
        if (active && r.data.data) {
          setData(r.data.data);
          setPolicy(r.data.data.configuracion);
          setClose(r.data.data.cerrado);
        }
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || 'No se pudieron cargar las reglas');
      });
    return () => {
      active = false;
    };
  }, [period, grade, reload]);
  async function save(event?: FormEvent, reopen = false) {
    event?.preventDefault();
    if (!policy || !data || saving) return;
    setSaving(true);
    setError('');
    try {
      await libretasApi.saveRules(
        period,
        grade,
        reopen ? data.configuracion : policy,
        data.revision,
        reopen ? false : close
      );
      onSaved();
    } catch (e: any) {
      setError(e.response?.data?.message || 'No se pudieron guardar las reglas');
    } finally {
      setSaving(false);
    }
  }
  return (
    <Modal
      isOpen
      onClose={() => {
        if (!saving) onClose();
      }}
      title="Reglas de la libreta"
      size="xl"
    >
      {error && (
        <div role="alert" className="mb-3 text-sm text-red-600">
          {error}
          <button
            type="button"
            className="btn-secondary ml-2"
            disabled={saving}
            onClick={() => setReload((n) => n + 1)}
          >
            Actualizar reglas
          </button>
        </div>
      )}
      {!policy || !data ? (
        <p role="status">Cargando reglas…</p>
      ) : (
        <form onSubmit={save} className="space-y-5">
          <p className="text-sm font-semibold">
            {data.periodo} · {data.grado}
          </p>
          <p className="text-sm text-gray-500">
            Estas reglas se aplican a todos los alumnos y cursos de este grado y periodo. Dentro de cada
            categoría, las evaluaciones tienen el mismo peso.
          </p>
          {data.cerrado && (
            <p className="rounded-xl bg-gray-100 p-3 text-sm dark:bg-gray-800">
              Reglas cerradas. Reabre la revisión para modificarlas. Las libretas ya emitidas conservarán su
              contenido.
            </p>
          )}
          <fieldset disabled={saving || data.cerrado} className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                Presentación de la nota
                <select
                  className="input-field mt-1"
                  value={policy.escala}
                  onChange={(e) =>
                    setPolicy({ ...policy, escala: e.target.value as LibretaPolicy['escala'] })
                  }
                >
                  <option value="numerica">Numérica</option>
                  <option value="literal">Literal: AD, A, B, C</option>
                </select>
              </label>
              {(['maxima', 'minima', 'decimales'] as const).map((key) => (
                <label className="text-sm" key={key}>
                  {
                    {
                      maxima: 'Escala máxima',
                      minima: 'Nota mínima aprobatoria',
                      decimales: 'Decimales finales'
                    }[key]
                  }
                  <input
                    required
                    className="input-field mt-1"
                    type="number"
                    min={key === 'maxima' ? 1 : 0}
                    max={key === 'decimales' ? 2 : 100}
                    step={key === 'decimales' ? 1 : '0.01'}
                    value={policy[key]}
                    onChange={(e) => setPolicy({ ...policy, [key]: Number(e.target.value) })}
                  />
                </label>
              ))}
            </div>
            <fieldset>
              <legend className="mb-2 font-semibold">
                Ponderaciones · Total {Object.values(policy.pesos).reduce((s, n) => s + n, 0)} %
              </legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {(['practica', 'trabajo', 'examen'] as const).map((key) => (
                  <label className="text-sm" key={key}>
                    {labels[key]} (%)
                    <input
                      className="input-field mt-1"
                      required
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={policy.pesos[key]}
                      onChange={(e) =>
                        setPolicy({ ...policy, pesos: { ...policy.pesos, [key]: Number(e.target.value) } })
                      }
                    />
                  </label>
                ))}
              </div>
            </fieldset>
            {policy.escala === 'literal' && (
              <fieldset>
                <legend className="font-semibold">Valor mínimo de cada nivel (C: por debajo de B)</legend>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  {(['AD', 'A', 'B'] as const).map((key) => (
                    <label className="text-sm" key={key}>
                      {key}
                      <input
                        className="input-field mt-1"
                        type="number"
                        step="0.01"
                        required
                        value={policy.niveles[key]}
                        onChange={(e) =>
                          setPolicy({
                            ...policy,
                            niveles: { ...policy.niveles, [key]: Number(e.target.value) }
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <label className="flex items-start gap-3 text-sm">
              <input
                className="mt-1"
                type="checkbox"
                checked={policy.normalizar}
                onChange={(e) => setPolicy({ ...policy, normalizar: e.target.checked })}
              />
              <span>
                Autorizar conversión proporcional a la escala elegida: nota ÷ máximo de evaluación × escala
                máxima.
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm">
              <input
                className="mt-1"
                type="checkbox"
                checked={policy.excluir_historicas}
                onChange={(e) => setPolicy({ ...policy, excluir_historicas: e.target.checked })}
              />
              <span>
                Excluir del promedio las notas históricas sin evaluación vinculada, después de revisarlas.
                Seguirán visibles en la libreta.
              </span>
            </label>
            <label className="block text-sm">
              Regla de recuperación
              <select
                className="input-field mt-1"
                value={policy.recuperacion}
                onChange={(e) =>
                  setPolicy({ ...policy, recuperacion: e.target.value as LibretaPolicy['recuperacion'] })
                }
              >
                <option value="mayor">Conservar la mayor de ambas notas</option>
                <option value="reemplazar">Reemplazar la original por la recuperación</option>
                <option value="promediar">Promediar original y recuperación</option>
              </select>
            </label>
            <details>
              <summary className="cursor-pointer py-2 font-semibold">
                Clasificar evaluaciones y vincular recuperaciones ({data.evaluaciones.length})
              </summary>
              <div className="mt-3 space-y-3">
                {data.evaluaciones.map((ev) => (
                  <section className="rounded-xl border border-gray-200 p-3 dark:border-gray-700" key={ev.id}>
                    <h3 className="text-sm font-semibold">
                      {ev.curso} · {ev.nombre}
                    </h3>
                    <p className="text-xs text-gray-500">
                      Tipo registrado: {ev.tipo} · Escala {ev.nota_maxima}
                    </p>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                      <label className="text-sm">
                        Categoría de {ev.nombre}
                        <select
                          className="input-field mt-1"
                          value={policy.categorias[String(ev.id)] || ''}
                          onChange={(e) => {
                            const next = { ...policy.categorias };
                            if (e.target.value)
                              next[String(ev.id)] = e.target.value as 'practica' | 'trabajo' | 'examen';
                            else delete next[String(ev.id)];
                            setPolicy({ ...policy, categorias: next });
                          }}
                        >
                          <option value="">Según el tipo registrado</option>
                          {Object.entries(labels).map(([key, label]) => (
                            <option key={key} value={key}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-sm">
                        Recuperación: {ev.nombre}
                        <select
                          className="input-field mt-1"
                          value={policy.recuperaciones[String(ev.id)] || ''}
                          onChange={(e) => {
                            const next = { ...policy.recuperaciones };
                            if (e.target.value) next[String(ev.id)] = Number(e.target.value);
                            else delete next[String(ev.id)];
                            setPolicy({ ...policy, recuperaciones: next });
                          }}
                        >
                          <option value="">Evaluación original</option>
                          {data.evaluaciones
                            .filter(
                              (original) =>
                                original.id !== ev.id &&
                                original.curso_id === ev.curso_id &&
                                !policy.recuperaciones[String(original.id)]
                            )
                            .map((original) => (
                              <option key={original.id} value={original.id}>
                                Recupera: {original.nombre}
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>
                  </section>
                ))}
              </div>
            </details>
            <p className="text-xs text-gray-500">
              Las notas faltantes y las categorías sin completar dejan la nota final pendiente. Se redondea
              una sola vez; aprobación y niveles se determinan con esa nota final redondeada.
            </p>
            <label className="flex items-start gap-3 text-sm font-medium">
              <input
                className="mt-1"
                type="checkbox"
                checked={close}
                onChange={(e) => setClose(e.target.checked)}
              />
              <span>
                He revisado las reglas y cierro este grado/periodo para habilitar la emisión definitiva.
              </span>
            </label>
          </fieldset>
          <div className="form-actions">
            <button type="button" disabled={saving} className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            {data.cerrado ? (
              <button
                type="button"
                disabled={saving}
                className="btn-primary"
                onClick={() => void save(undefined, true)}
              >
                Reabrir revisión
              </button>
            ) : (
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? 'Guardando…' : 'Guardar reglas'}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  );
}
