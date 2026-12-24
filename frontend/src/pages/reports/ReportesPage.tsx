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
  useEffect(() => {
    let active = true;
    setLoading(true);
    setData([]);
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
        if (active) setError(e.response?.data?.message || 'No se pudo cargar el reporte');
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
    { key: 'grado', label: 'Grado', render: (r: any) => r.grado || 'Sin grado identificable' }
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
              { key: 'tipo_riesgo', label: 'Riesgo' },
              { key: 'descripcion', label: 'Descripción' }
            ]
          : [
              { key: 'titulo', label: 'Título' },
              { key: 'categoria', label: 'Categoría' },
              { key: 'estado', label: 'Estado' },
              { key: 'obligatorio', label: 'Obligatorio', render: (r: any) => (r.obligatorio ? 'Sí' : 'No') },
              {
                key: 'fecha_subida',
                label: 'Fecha',
                render: (r: any) => new Date(r.fecha_subida).toLocaleDateString()
              }
            ];
  return (
    <div className="space-y-4">
      <PageHeading
        title="Reportes"
        description="Consulta rendimiento, asistencia y los demás reportes del sistema."
      />
      <div className="flex flex-wrap gap-3 justify-between">
        <div className="flex flex-wrap gap-1 rounded-lg bg-gray-100 p-1">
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
              onClick={() => setTab(key)}
              className={`px-3 py-2 rounded-md text-sm ${tab === key ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {error && (
        <div role="alert" className="card text-red-600">
          {error}
          <button className="btn-secondary ml-3" onClick={() => setReload((v) => v + 1)}>
            Reintentar
          </button>
        </div>
      )}
      {tab === 'rendimiento' && (
        <p className="text-sm text-gray-600">
          Promedios separados por periodo, grado, curso y escala; no constituyen una nota final. La aprobación
          requiere definir umbrales y ponderaciones. Las notas históricas sin escala permanecen identificadas.
        </p>
      )}
      {tab === 'asistencia' && (
        <p className="text-sm text-gray-600">
          Varias clases pueden ocurrir el mismo día. Los registros antiguos ambiguos se muestran sin periodo
          al consultar todos; no se atribuyen a un periodo por suposición. El porcentaje cuenta únicamente
          registros presentes.
        </p>
      )}
      {!error && <DataTable columns={columns} data={data} isLoading={loading} />}
    </div>
  );
}
