import PageHeading from '../../components/ui/PageHeading';
import { Guardando, KipuAvance } from '../../components/ui/KipuCargando';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FileSpreadsheet, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import Badge from '../../components/ui/Badge';
import { alumnosApi } from '../../api/endpoints';
import { ESTADOS_ALUMNO } from '../tramites/tramites';

const COLUMNAS: [string, string, boolean][] = [
  ['dni', 'DNI del alumno (8 dígitos). Muy recomendado para ubicarlo después.', false],
  ['nombres', 'Nombres del alumno.', true],
  ['apellidos', 'Apellidos del alumno.', true],
  ['fecha_nacimiento', 'DD/MM/AAAA.', false],
  ['genero', 'M o F.', false],
  ['estado', 'egresado, retirado o trasladado. Si está vacío: egresado.', false],
  ['anio_ingreso', 'Año en que empezó en el colegio. Ej.: 2015.', false],
  ['anio_ultimo_estudio', 'Último año que estudió en el colegio. Ej.: 2023.', false],
  ['ultimo_grado', 'Último grado cursado. Ej.: 5.° de secundaria.', false],
  ['telefono', '', false],
  ['direccion', '', false],
  ['observaciones', '', false],
  [
    'apoderado_dni',
    'Si el apoderado ya existe en el sistema, se vincula; si no, se registra sin cuenta de acceso.',
    false
  ],
  ['apoderado_nombres', 'Obligatorio si el apoderado es nuevo.', false],
  ['apoderado_apellidos', 'Obligatorio si el apoderado es nuevo.', false],
  ['apoderado_telefono', '', false],
  ['parentesco', 'Ej.: madre, padre, tutor.', false]
];

interface Fila {
  fila: number;
  errores: string[];
  advertencias: string[];
  datos: any;
}
interface Vista {
  total: number;
  validas: number;
  con_errores: number;
  columnas_ignoradas: string[];
  filas: Fila[];
}

function descargarPlantilla() {
  // CSV con ";" y BOM: Excel en español lo abre en columnas y con tildes correctas.
  const contenido = '﻿' + COLUMNAS.map((c) => c[0]).join(';') + '\r\n';
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'plantilla_exalumnos.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const MAX_VISIBLES = 300;

export default function ImportarExalumnosPage() {
  const navigate = useNavigate();
  const [archivo, setArchivo] = useState<File | null>(null);
  const [vista, setVista] = useState<Vista | null>(null);
  const [cargando, setCargando] = useState<'revisar' | 'importar' | null>(null);
  const [error, setError] = useState('');
  const [soloProblemas, setSoloProblemas] = useState(false);
  const [resultado, setResultado] = useState<{ importados: number; apoderados_creados: number } | null>(null);

  const [subida, setSubida] = useState<{ hecho: number; total: number } | null>(null);
  // Del trabajo del servidor no se sabe el avance: el kipu solo cuenta lo subido.
  const alSubir = (hecho: number, total: number) => setSubida({ hecho, total });

  const revisar = async () => {
    if (!archivo || cargando) return;
    setCargando('revisar');
    setError('');
    setVista(null);
    setResultado(null);
    try {
      const res = await alumnosApi.importarHistoricos(archivo, 'vista_previa', alSubir);
      setVista(res.data.data);
      setSoloProblemas(res.data.data.con_errores > 0);
    } catch (e: any) {
      setError(e.response?.data?.message || 'No se pudo leer el archivo');
    } finally {
      setCargando(null);
      setSubida(null);
    }
  };

  const importar = async () => {
    if (!archivo || !vista || vista.con_errores || cargando) return;
    if (!window.confirm(`Se registrarán ${vista.validas} exalumnos. ¿Continuar?`)) return;
    setCargando('importar');
    setError('');
    try {
      const res = await alumnosApi.importarHistoricos(archivo, 'confirmar', alSubir);
      setResultado(res.data.data);
      setVista(null);
      setArchivo(null);
      toast.success(res.data.message || 'Importación completa');
    } catch (e: any) {
      setError(e.response?.data?.message || 'No se importó ningún alumno');
      if (e.response?.data?.data?.filas) setVista(e.response.data.data);
    } finally {
      setCargando(null);
      setSubida(null);
    }
  };

  const filas = vista
    ? vista.filas.filter((f) => !soloProblemas || f.errores.length || f.advertencias.length)
    : [];

  return (
    <div className="space-y-5">
      <PageHeading
        title="Importar exalumnos desde Excel"
        description="Carga a los alumnos que estudiaron antes del sistema. Solo se guardan sus datos: no se crean matrículas, notas ni cuentas de acceso."
      >
        <button type="button" className="btn-secondary" onClick={() => navigate('/exalumnos')}>
          Volver a exalumnos
        </button>
      </PageHeading>

      {resultado && (
        <div
          className="aviso"
          role="status"
        >
          <div className="space-y-2">
            <p className="font-bold">
              {resultado.importados} exalumnos importados
              {resultado.apoderados_creados
                ? ` y ${resultado.apoderados_creados} apoderados registrados`
                : ''}
              .
            </p>
            <button type="button" className="btn-primary" onClick={() => navigate('/exalumnos')}>
              Ver exalumnos
            </button>
          </div>
        </div>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold">1. Prepara el archivo</h2>
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Descarga la plantilla, ábrela en Excel y pega una fila por alumno. Puedes guardarla como Excel
          (.xlsx) o CSV. Solo <b>nombres</b> y <b>apellidos</b> son obligatorios; los encabezados deben quedar
          en la primera fila.
        </p>
        <button type="button" className="btn-secondary flex items-center gap-2" onClick={descargarPlantilla}>
          <Download className="h-4 w-4" /> Descargar plantilla
        </button>
        <details className="text-sm">
          <summary className="cursor-pointer font-bold text-(--app-enlace)">Ver qué va en cada columna</summary>
          <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
            {COLUMNAS.map(([c, ayuda, req]) => (
              <div key={c}>
                <dt className="inline font-mono text-xs">
                  {c}
                  {req ? ' *' : ''}
                </dt>
                {ayuda && <dd className="inline text-gray-500">: {ayuda}</dd>}
              </div>
            ))}
          </dl>
        </details>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">2. Revisa antes de importar</h2>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="btn-secondary flex cursor-pointer items-center justify-center gap-2">
            <FileSpreadsheet className="h-4 w-4" /> {archivo ? 'Cambiar archivo' : 'Elegir archivo'}
            <input
              type="file"
              accept=".xlsx,.csv"
              className="sr-only"
              onChange={(e) => {
                setArchivo(e.target.files?.[0] || null);
                setVista(null);
                setError('');
                setResultado(null);
                e.target.value = '';
              }}
            />
          </label>
          {archivo && <span className="truncate text-sm text-gray-600">{archivo.name}</span>}
          <button
            type="button"
            className="btn-primary sm:ml-auto"
            disabled={!archivo || !!cargando}
            onClick={() => void revisar()}
          >
            {cargando === 'revisar' ? <Guardando texto="Revisando…" /> : 'Revisar archivo'}
          </button>
        </div>
        {subida && (
          <KipuAvance {...subida} texto="Archivo subido" formato={(n) => `${Math.max(1, Math.round(n / 1024))} KB`} />
        )}
        {error && (
          <p role="alert" className="rounded-lg border border-red-200 p-3 text-sm text-red-600">
            {error}
          </p>
        )}
      </section>

      {vista && (
        <section className="card space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="info">{vista.total} filas</Badge>
            <Badge variant="success">{vista.validas} listas</Badge>
            {vista.con_errores > 0 && <Badge variant="danger">{vista.con_errores} con errores</Badge>}
          </div>
          {vista.columnas_ignoradas.length > 0 && (
            <p className="text-sm text-amber-700">
              Columnas no reconocidas (se ignoran): {vista.columnas_ignoradas.join(', ')}
            </p>
          )}
          {vista.con_errores > 0 ? (
            <p className="flex items-start gap-2 text-sm text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Corrige las filas con errores en tu Excel
              y vuelve a elegir el archivo. No se importa nada hasta que todas estén bien.
            </p>
          ) : (
            <p className="text-sm text-green-700">Todo listo. Las advertencias no impiden importar.</p>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={soloProblemas}
              onChange={(e) => setSoloProblemas(e.target.checked)}
              className="rounded"
            />{' '}
            Mostrar solo filas con errores o advertencias
          </label>

          <div className="overflow-x-auto">
            <table className="tabla">
              <thead>
                <tr>
                  <th scope="col">Fila</th>
                  <th scope="col">Alumno</th>
                  <th scope="col">DNI</th>
                  <th scope="col">Situación</th>
                  <th scope="col">Último año / grado</th>
                  <th scope="col">Revisión</th>
                </tr>
              </thead>
              <tbody>
                {filas.slice(0, MAX_VISIBLES).map((f) => (
                  <tr
                    key={f.fila}
                    className={`align-top ${f.errores.length ? 'bg-red-50 dark:bg-red-950/40' : ''}`}
                  >
                    <td className="tabular-nums">{f.fila}</td>
                    <td>
                      {f.datos.apellido}, {f.datos.nombre}
                    </td>
                    <td>{f.datos.dni || 'Sin registrar'}</td>
                    <td>{ESTADOS_ALUMNO[f.datos.estado] || f.datos.estado}</td>
                    <td>
                      {[f.datos.anio_ultimo_estudio, f.datos.ultimo_grado_cursado]
                        .filter(Boolean)
                        .join(', ') || 'Sin registrar'}
                    </td>
                    <td>
                      {f.errores.map((m) => (
                        <p key={m} className="text-red-700 dark:text-red-300">
                          ✕ {m}
                        </p>
                      ))}
                      {f.advertencias.map((m) => (
                        <p key={m} className="text-amber-700 dark:text-amber-300">
                          ! {m}
                        </p>
                      ))}
                      {!f.errores.length && !f.advertencias.length && (
                        <span className="text-green-700">OK</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filas.length > MAX_VISIBLES && (
              <p className="mt-2 text-xs text-gray-500">
                Se muestran las primeras {MAX_VISIBLES} de {filas.length} filas.
              </p>
            )}
            {!filas.length && (
              <p className="py-4 text-center text-sm text-gray-500">No hay filas con problemas.</p>
            )}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn-primary"
              disabled={!!vista.con_errores || !vista.validas || !!cargando}
              onClick={() => void importar()}
            >
              {cargando === 'importar' ? <Guardando texto="Importando…" /> : `Importar ${vista.validas} exalumnos`}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
