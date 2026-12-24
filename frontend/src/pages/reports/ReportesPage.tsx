import { mayuscula } from '../../utils/saludo';
import { KipuDatos } from '../../components/ui/kipu';
import { useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, MarcaPestana } from '../../components/ui/KipuCargando';
import PageHeading from '../../components/ui/PageHeading';
import { useEffect, useState } from 'react';
import DataTable from '../../components/ui/DataTable';
import { reportesApi } from '../../api/endpoints';
import { usePeriodo } from '../../context/PeriodoContext';
type Kind = 'rendimiento' | 'asistencia' | 'riesgo' | 'documentos';
export default function ReportesPage() {
  const [tab, setTab] = useState<Kind>('rendimiento'),
    [data, setData] = useState<any[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  // Contexto global de periodo académico (vigente por defecto)
  const { periodoId: period } = usePeriodo();
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = period ? { periodo_id: period } : {};
    const task =
      tab === 'rendimiento'
        ? reportesApi.getRendimiento(params)
        : tab === 'asistencia'
          ? reportesApi.getAsistencia(params)
          : tab === 'riesgo'
            ? reportesApi.getAlumnosEnRiesgo()
            : reportesApi.getDocumentos();
    task
      .then((r) => {
        if (active) setData(r.data.data || []);
      })
      .catch((e) => {
        if (!active) return;
        setData([]);
        setError(e.response?.data?.message || 'No se pudo cargar el reporte');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, period, reload]);
  const academic = [
    { key: 'periodo', label: 'Periodo', render: (r: any) => r.periodo || 'Sin periodo identificable' },
    { key: 'grado', label: 'Grado', summary: true, render: (r: any) => r.grado || 'Sin grado identificable' }
  ];
  const student = { key: 'nombre', label: 'Alumno', render: (r: any) => `${r.nombre} ${r.apellido}` };
  const columns =
    tab === 'rendimiento'
      ? [
          ...academic,
          { key: 'curso', label: 'Curso' },
          {
            key: 'escala_maxima',
            label: 'Máximo de escala',
            render: (r: any) => r.escala_maxima ?? 'Histórica sin escala'
          },
          {
            key: 'promedio',
            summary: true,
            label: 'Promedio de notas',
            render: (r: any) => r.promedio ?? 'No comparable sin escala'
          },
          { key: 'total_alumnos', label: 'Alumnos' },
          { key: 'total_evaluaciones', label: 'Evaluaciones vinculadas' },
          { key: 'total_notas', label: 'Notas' },
          { key: 'notas_sin_evaluacion', label: 'Notas históricas' }
        ]
      : tab === 'asistencia'
        ? [
            student,
            ...academic,
            { key: 'total_dias', label: 'Días únicos' },
            { key: 'total_sesiones', label: 'Registros de clase' },
            { key: 'presentes', label: 'Presentes' },
            { key: 'ausentes', label: 'Ausentes' },
            { key: 'tardanzas', label: 'Tardanzas' },
            { key: 'justificados', label: 'Justificados' },
            { key: 'porcentaje', label: 'Presencia por registro (%)' }
          ]
        : tab === 'riesgo'
          ? [
              student,
              { key: 'codigo_alumno', label: 'Código' },
              {
                key: 'grado',
                label: 'Matrículas activas del periodo vigente',
                render: (r: any) => r.grado || 'Sin matrícula vigente'
              },
              { key: 'tipo_riesgo', label: 'Riesgo', render: (r: any) => mayuscula(String(r.tipo_riesgo || '').replace(/_/g, ' ')) },
              { key: 'descripcion', label: 'Descripción' }
            ]
          : [
              { key: 'titulo', label: 'Título' },
              { key: 'categoria', label: 'Categoría' },
              { key: 'estado', label: 'Estado', summary: true, render: (r: any) => mayuscula(r.estado || '') },
              { key: 'obligatorio', label: 'Obligatorio', render: (r: any) => (r.obligatorio ? 'Sí' : 'No') },
              {
                key: 'fecha_subida',
                label: 'Fecha',
                render: (r: any) => new Date(r.fecha_subida).toLocaleDateString()
              }
            ];
  // Un promedio por grado, solo con notas sobre 20: las demás escalas no se pueden mezclar.
  const grados = new Map<string, { suma: number; notas: number }>();
  if (tab === 'rendimiento')
    for (const r of data) {
      if (Number(r.escala_maxima) !== 20 || r.promedio == null || !r.grado) continue;
      const g = grados.get(r.grado) || { suma: 0, notas: 0 };
      g.suma += Number(r.promedio) * Number(r.total_notas);
      g.notas += Number(r.total_notas);
      grados.set(r.grado, g);
    }
  const promedios = [...grados]
    .filter(([, g]) => g.notas > 0)
    .map(([texto, g]) => ({ texto, valor: Number((g.suma / g.notas).toFixed(1)) }));
  return (
    <div className="space-y-5">
      <PageHeading
        title="Reportes"
        description="Consulta rendimiento, asistencia y los demás reportes del sistema."
      />
        <div className="mov-pestanas">
          <MarcaPestana />
          {(
            [
              ['rendimiento', 'Rendimiento'],
              ['asistencia', 'Asistencia'],
              ['riesgo', 'Alumnos en riesgo'],
              ['documentos', 'Documentos']
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              onClick={() => {
                if (key === tab) return;
                setData([]);
                setTab(key);
              }}
              aria-pressed={tab === key}
            >
              {label}
            </button>
          ))}
        </div>
      {error && (
        <ErrorCarga detalle={error} onReintentar={() => setReload((v) => v + 1)} />
      )}
      {tab === 'rendimiento' && (
        <p className="max-w-prose text-gray-500">
          Promedios separados por periodo, grado, curso y escala; no constituyen una nota final. La aprobación
          requiere definir umbrales y ponderaciones. Las notas históricas sin escala permanecen identificadas.
        </p>
      )}
      {promedios.length > 0 && (
        <section className="panel-kipu" aria-labelledby="promedio-grado">
          <h2 id="promedio-grado">Promedio por grado</h2>
          <p className="mb-4">Todas las notas registradas sobre 20.</p>
          <KipuDatos dibujar datos={promedios} />
        </section>
      )}
      {tab === 'asistencia' && (
        <p className="max-w-prose text-gray-500">
          Varias clases pueden ocurrir el mismo día. Los registros antiguos ambiguos se muestran sin periodo
          al consultar todos; no se atribuyen a un periodo por suposición. El porcentaje cuenta únicamente
          registros presentes.
        </p>
      )}
      {!error && <DataTable columns={columns} data={data} isLoading={loading} />}
    </div>
  );
}
