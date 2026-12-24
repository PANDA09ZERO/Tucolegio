import StatCard from '../../components/ui/StatCard';
import { EsqueletoLineas } from '../../components/ui/Esqueletos';
import { useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, Guardando, MarcaPestana } from '../../components/ui/KipuCargando';
import PageHeading from '../../components/ui/PageHeading';
import { FormEvent, useEffect, useState } from 'react';
import axios from 'axios';
import {
  mensualidadesApi,
  pagosMatriculaApi,
  sueldosApi,
  profesoresApi,
  alumnosApi,
  recibosApi
} from '../../api/endpoints';
import Modal from '../../components/ui/Modal';
import Badge from '../../components/ui/Badge';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import DataTable from '../../components/ui/DataTable';
import SearchInput from '../../components/ui/SearchInput';
import toast from 'react-hot-toast';
import ReciboModal from '../../components/recibos/ReciboModal';
import { usePeriodo } from '../../context/PeriodoContext';

type Tab = 'matriculas' | 'mensualidades' | 'sueldos';
type Pago = { id: number; [key: string]: any };
type Persona = {
  id: number;
  nombre: string;
  apellido: string;
  codigo_alumno?: string;
  activo?: number | boolean;
};
const meses = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre'
];
const apis = { matriculas: pagosMatriculaApi, mensualidades: mensualidadesApi, sueldos: sueldosApi };
const labels = { matriculas: 'Matrícula', mensualidades: 'Mensualidad', sueldos: 'Pago de profesor' };
const tipos = { matriculas: 'matricula', mensualidades: 'mensualidad', sueldos: 'sueldo' } as const;
const filtrosEstado: Record<string, string> = {
  '': 'Todos',
  pendiente: 'Pendientes',
  vencido: 'Vencidos',
  pagado: 'Pagados',
  descuento: 'Con descuento',
  rechazado: 'Rechazados',
  anulado: 'Anulados'
};
const motivos = ['Monto equivocado', 'Alumno equivocado', 'Pago repetido', 'Otro'];
const datosPago = { forma_pago: 'Efectivo', operacion: '', pagador: '' };
type DatosPago = typeof datosPago;

function Opciones({
  nombre,
  opciones,
  valor,
  onChange
}: {
  nombre: string;
  opciones: string[];
  valor: string;
  onChange: (valor: string) => void;
}) {
  return (
    <div role="group" aria-label={nombre} className="opciones">
      {opciones.map((o) => (
        <button key={o} type="button" aria-pressed={valor === o} onClick={() => onChange(o)}>
          {nombre === 'Estado' ? filtrosEstado[o] : o}
        </button>
      ))}
    </div>
  );
}
/** Lo que sale en el recibo además del monto y la fecha. */
function CamposRecibo({
  datos,
  onChange,
  conPagador
}: {
  datos: DatosPago;
  onChange: (datos: DatosPago) => void;
  conPagador: boolean;
}) {
  return (
    <>
      <div className="space-y-1">
        <p className="font-semibold">Forma de pago</p>
        <Opciones
          nombre="Forma de pago"
          opciones={['Efectivo', 'Yape', 'Transferencia']}
          valor={datos.forma_pago}
          onChange={(forma_pago) => onChange({ ...datos, forma_pago })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {conPagador && (
          <label className="block font-semibold">
            Quién paga
            <input
              className="input-field mt-1"
              maxLength={200}
              placeholder="Su apoderado"
              value={datos.pagador}
              onChange={(e) => onChange({ ...datos, pagador: e.target.value })}
            />
          </label>
        )}
        <label className="block font-semibold">
          N.º de operación (opcional)
          <input
            className="input-field mt-1"
            maxLength={40}
            value={datos.operacion}
            onChange={(e) => onChange({ ...datos, operacion: e.target.value })}
          />
        </label>
      </div>
    </>
  );
}
const dinero = (v: unknown) => `S/ ${Number(v || 0).toFixed(2)}`;
const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
function mensaje(error: unknown) {
  return axios.isAxiosError(error)
    ? error.response?.data?.message || 'No se pudo conectar con el servidor'
    : error instanceof Error
      ? error.message
      : 'No se pudo completar la operación';
}
async function personas(
  api: typeof alumnosApi | typeof profesoresApi,
  params: Record<string, boolean> = {}
): Promise<Persona[]> {
  const result: Persona[] = [];
  let page = 1,
    pages = 1;
  do {
    const res = await api.getAll({ page, limit: 100, ...params });
    result.push(...res.data.data);
    pages = res.data.totalPages;
    page++;
  } while (page <= pages);
  return result;
}
export default function PagosPage() {
  const [tab, setTab] = useState<Tab>('matriculas');
  const [data, setData] = useState<Pago[]>([]),
    [resumen, setResumen] = useState<any[]>([]),
    [deudas, setDeudas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [listError, setListError] = useState(''),
    [loadingLists, setLoadingLists] = useState(true);
  const [alumnos, setAlumnos] = useState<Persona[]>([]),
    [profesores, setProfesores] = useState<Persona[]>([]);
  // Contexto global de periodo académico (vigente por defecto) — reemplaza el filtro local
  const { periodoId: periodo, periodos } = usePeriodo();
  const [search, setSearch] = useState(''),
    [debouncedSearch, setDebouncedSearch] = useState(''),
    [estado, setEstado] = useState(''),
    [mes, setMes] = useState(''),
    [año, setAño] = useState(hoy().slice(0, 4));
  const [page, setPage] = useState(1),
    [total, setTotal] = useState(0),
    [pages, setPages] = useState(1),
    [reload, setReload] = useState(0);
  const [show, setShow] = useState(false),
    [editing, setEditing] = useState<Pago | null>(null),
    [saving, setSaving] = useState(false),
    [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    persona: '',
    periodo: '',
    matricula: '',
    mensual: '',
    monto: '',
    estado: 'pendiente',
    fecha: ''
  });
  const [deleteId, setDeleteId] = useState<number | null>(null),
    [payment, setPayment] = useState<Pago | null>(null),
    [paymentDate, setPaymentDate] = useState(hoy()),
    [datos, setDatos] = useState(datosPago);
  const [recibo, setRecibo] = useState<{ id: number; mensaje: string } | null>(null),
    [anular, setAnular] = useState<Pago | null>(null),
    [motivo, setMotivo] = useState('');
  const verAnulados = estado === 'anulado';
  const [matriculaOptions, setMatriculaOptions] = useState<
    { id: number; periodoId: number; periodo: string; grados: string }[]
  >([]);
  const [loadingMatriculas, setLoadingMatriculas] = useState(false);
  const [matriculaError, setMatriculaError] = useState('');
  useActualizar(() => setReload((v) => v + 1));
  useEffect(() => {
    let active = true;
    if (!show || tab !== 'matriculas' || !form.persona) {
      setMatriculaOptions([]);
      setMatriculaError('');
      setLoadingMatriculas(false);
      return;
    }
    setLoadingMatriculas(true);
    setMatriculaOptions([]);
    setMatriculaError('');
    alumnosApi
      .getMatriculas(Number(form.persona))
      .then((response) => {
        if (!active) return;
        const grouped = new Map<
          number,
          { id: number; periodoId: number; periodo: string; grados: Set<string> }
        >();
        for (const m of response.data.data || []) {
          if (!grouped.has(m.periodo_academico_id))
            grouped.set(m.periodo_academico_id, {
              id: m.id,
              periodoId: m.periodo_academico_id,
              periodo: m.periodo,
              grados: new Set()
            });
          const option = grouped.get(m.periodo_academico_id)!;
          option.id = Math.min(option.id, m.id);
          if (m.grado) option.grados.add(m.grado);
        }
        const options = [...grouped.values()].map((m) => ({ ...m, grados: [...m.grados].join(', ') }));
        const available = editing
          ? options.filter((m) => m.periodoId === Number(editing.periodo_academico_id))
          : options;
        setMatriculaOptions(available);
        setForm((current) => ({
          ...current,
          matricula: available.length === 1 ? String(available[0].id) : ''
        }));
        if (!available.length)
          setMatriculaError(
            'El alumno no tiene una matrícula académica disponible. Registra primero su matrícula.'
          );
      })
      .catch((e) => {
        if (active) setMatriculaError(mensaje(e));
      })
      .finally(() => {
        if (active) setLoadingMatriculas(false);
      });
    return () => {
      active = false;
    };
  }, [show, tab, form.persona, editing]);
  const matriculaElegida = matriculaOptions.find((m) => String(m.id) === form.matricula);
  const estados =
    tab === 'mensualidades'
      ? ['pendiente', 'pagado', 'vencido', 'descuento']
      : tab === 'sueldos'
        ? ['pendiente', 'pagado', 'rechazado']
        : ['pendiente', 'pagado'];
  useEffect(() => {
    let active = true;
    Promise.all([personas(alumnosApi), personas(profesoresApi, { incluir_inactivos: true })])
      .then(([a, p]) => {
        if (active) {
          setAlumnos(a);
          setProfesores(p);
        }
      })
      .catch((e) => {
        if (active) setListError(mensaje(e));
      })
      .finally(() => {
        if (active) setLoadingLists(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    setPage(1); /* eslint-disable-next-line react-hooks/exhaustive-deps */
  }, [periodo]);
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    let active = true;
    const params = {
      search: debouncedSearch || undefined,
      estado: estado || undefined,
      ...(tab !== 'sueldos' ? { periodo_academico_id: periodo || undefined } : {}),
      ...(tab !== 'matriculas' ? { mes: mes || undefined, año } : {})
    };
    setLoading(true);
    setError('');
    Promise.all([
      verAnulados
        ? recibosApi.getAnulados({ tipo: tipos[tab], search: params.search, page, limit: 15 })
        : apis[tab].getAll({ ...params, page, limit: 15 }),
      verAnulados ? Promise.resolve({ data: { data: [] } }) : apis[tab].getResumen(params),
      tab === 'mensualidades' && (!estado || ['pendiente', 'vencido'].includes(estado))
        ? mensualidadesApi.getAlumnosConDeuda(params)
        : Promise.resolve(null)
    ])
      .then(([rows, summary, debt]) => {
        if (active) {
          setData(rows.data.data);
          setTotal(rows.data.total);
          setPages(Math.max(1, rows.data.totalPages));
          setResumen(summary.data.data || []);
          setDeudas(debt?.data.data || []);
        }
      })
      .catch((e) => {
        if (active) setError(mensaje(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, debouncedSearch, estado, verAnulados, periodo, mes, año, page, reload]);
  function cambiarTab(next: Tab) {
    setTab(next);
    setData([]);
    setResumen([]);
    setDeudas([]);
    setEstado('');
    setMes('');
    setSearch('');
    setDebouncedSearch('');
    setPage(1);
    setShow(false);
    setPayment(null);
    setAnular(null);
    setDeleteId(null);
  }
  function abrir(row: Pago | null = null) {
    setEditing(row);
    setFormError('');
    setDatos({ ...datosPago, pagador: row?.apoderado || '' });
    setForm({
      matricula: '',
      persona: String(row?.profesor_id || row?.alumno_id || ''),
      periodo: String(row?.periodo_academico_id || periodo || ''),
      mensual: row?.mes
        ? `${row.año}-${String(meses.indexOf(row.mes) + 1).padStart(2, '0')}`
        : `${año}-${String(meses.indexOf(mes) + 1 || Number(hoy().slice(5, 7))).padStart(2, '0')}`,
      monto: String(row ? (tab === 'sueldos' ? row.monto_total : row.monto) : ''),
      estado: row?.estado || 'pendiente',
      fecha: row?.fecha_pago?.slice(0, 10) || ''
    });
    setShow(true);
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    const amount = Number(form.monto),
      [year, month] = form.mensual.split('-').map(Number);
    if (!form.persona || (tab === 'mensualidades' && !form.periodo)) {
      setFormError('Seleccione la persona y el periodo académico');
      return;
    }
    if (tab === 'matriculas' && !matriculaElegida) {
      setFormError('Seleccione una matrícula académica existente');
      return;
    }
    if (
      !/^\d+(\.\d{1,2})?$/.test(form.monto) ||
      !Number.isFinite(amount) ||
      amount < 0 ||
      amount > 99999999.99
    ) {
      setFormError('Indique un monto válido con hasta dos decimales');
      return;
    }
    if (
      tab !== 'matriculas' &&
      (!Number.isInteger(year) || year < 1901 || year > 2155 || !meses[month - 1])
    ) {
      setFormError('Seleccione un mes y año válidos');
      return;
    }
    if (tab !== 'sueldos' && form.estado === 'pagado' && !form.fecha) {
      setFormError('Indique la fecha de pago');
      return;
    }
    const body = {
      [tab === 'sueldos' ? 'profesor_id' : 'alumno_id']: Number(form.persona),
      monto: amount,
      ...(tab !== 'sueldos'
        ? { estado: form.estado, fecha_pago: form.estado === 'pagado' ? form.fecha : null }
        : {}),
      ...(tab === 'mensualidades' ? { periodo_academico_id: Number(form.periodo) } : {}),
      ...(tab === 'matriculas' ? { matricula_id: Number(form.matricula) } : {}),
      ...(tab !== 'matriculas' ? { mes: meses[month - 1], año: year } : {}),
      ...(conRecibo ? datos : {})
    };
    setSaving(true);
    try {
      const { data: res }: { data: any } = editing
        ? await apis[tab].update(editing.id, body)
        : await apis[tab].create(body);
      setShow(false);
      if (res.data?.recibo_id) verReciboNuevo(res.data, editing?.estado === 'pagado');
      else toast.success(editing ? 'Pago actualizado' : 'Concepto de pago registrado');
      setReload((v) => v + 1);
    } catch (e) {
      setFormError(mensaje(e));
    } finally {
      setSaving(false);
    }
  }
  function verReciboNuevo(res: any, yaPagado = false) {
    setRecibo({
      id: res.recibo_id,
      mensaje: yaPagado
        ? 'Recibo emitido.'
        : `Pago registrado.${res.avisados ? ' La familia ya recibió el aviso.' : ''}`
    });
  }
  async function confirmarAnulacion(e: FormEvent) {
    e.preventDefault();
    if (!anular || saving) return;
    if (!motivo) {
      setFormError('Elige el motivo para poder anular.');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await recibosApi.anular(anular.recibo_id, motivo);
      toast.success(`Recibo ${anular.recibo_numero} anulado. El pago vuelve a estar pendiente.`);
      setAnular(null);
      setReload((v) => v + 1);
    } catch (error) {
      setFormError(mensaje(error));
    } finally {
      setSaving(false);
    }
  }
  async function eliminar() {
    if (!deleteId || saving) return;
    setSaving(true);
    try {
      await apis[tab].delete(deleteId);
      toast.success('Pago eliminado');
      setDeleteId(null);
      setPage(1);
      setReload((v) => v + 1);
    } catch (e) {
      toast.error(mensaje(e));
    } finally {
      setSaving(false);
    }
  }
  async function pagar(e: FormEvent) {
    e.preventDefault();
    if (!payment || !paymentDate || saving) return;
    setSaving(true);
    setFormError('');
    try {
      const { data: res } = await apis[tab].update(payment.id, {
        estado: 'pagado',
        fecha_pago: paymentDate,
        ...datos
      });
      setPayment(null);
      verReciboNuevo(res.data, payment.estado === 'pagado');
      setReload((v) => v + 1);
    } catch (e) {
      setFormError(mensaje(e));
    } finally {
      setSaving(false);
    }
  }
  const sum = (key: string) => resumen.reduce((n, r) => n + Number(r[key] || 0), 0);
  const conRecibo = tab === 'sueldos' ? !editing || editing.estado === 'pagado' : form.estado === 'pagado';
  const persona = (r: Pago) =>
    tab === 'sueldos' ? `${r.profesor_nombre} ${r.profesor_apellido}` : `${r.alumno_nombre} ${r.alumno_apellido}`;
  const concepto = (r: Pago) => (tab === 'matriculas' ? `matrícula ${r.periodo}` : `${r.mes} ${r.año}`);
  const verRecibo = (id: number, de: string) => (
    <button
      type="button"
      className="btn-secondary min-h-11! px-3!"
      aria-label={`Ver recibo de ${de}`}
      onClick={() => setRecibo({ id, mensaje: '' })}
    >
      Ver recibo
    </button>
  );
  const pagoYRecibo = (fecha?: string, numero?: string) => (
    <>
      {fecha ? fecha.slice(0, 10) : 'Sin pagar'}
      {numero && <span className="block text-sm text-gray-500 dark:text-gray-400">N.º {numero}</span>}
    </>
  );
  const columnasAnulados = [
    { key: 'persona', label: tab === 'sueldos' ? 'Profesor' : 'Alumno' },
    { key: 'concepto', label: 'Concepto' },
    { key: 'monto', label: 'Monto', summary: true, render: (r: Pago) => dinero(r.monto) },
    { key: 'estado', label: 'Estado', render: () => <Badge variant="default">Anulado</Badge> },
    { key: 'fecha_pago', label: 'Pago y recibo', render: (r: Pago) => pagoYRecibo(r.fecha_pago, r.numero) },
    { key: 'anulado_motivo', label: 'Motivo' },
    { key: 'actions', label: '', render: (r: Pago) => verRecibo(r.id, `${r.persona}, anulado`) }
  ];
  const columns = [
    {
      key: 'persona',
      label: tab === 'sueldos' ? 'Profesor' : 'Alumno',
      render: (r: Pago) =>
        tab === 'sueldos' ? persona(r) : `${persona(r)} (${r.codigo_alumno})`
    },
    ...(tab !== 'sueldos' ? [{ key: 'periodo', label: 'Periodo académico' }] : []),
    ...(tab !== 'matriculas'
      ? [{ key: 'mes', label: 'Mes/año', render: (r: Pago) => `${r.mes} ${r.año}` }]
      : []),
    {
      key: 'monto',
      summary: true,
      label: 'Monto',
      render: (r: Pago) => dinero(tab === 'sueldos' ? r.monto_total : r.monto)
    },
    {
      key: 'estado',
      label: 'Estado',
      render: (r: Pago) => (
        <Badge variant={r.estado === 'pagado' ? 'success' : r.estado === 'pendiente' ? 'warning' : 'danger'}>
          {r.estado}
        </Badge>
      )
    },
    {
      key: 'fecha_pago',
      label: 'Pago y recibo',
      render: (r: Pago) => pagoYRecibo(r.fecha_pago, r.recibo_numero)
    },
    ...(tab === 'sueldos'
      ? [
          {
            key: 'historial',
            label: 'Detalle histórico',
            render: (r: Pago) => (
              <span className="text-sm text-gray-500">
                {[
                  r.curso_nombre,
                  `Base histórica: ${dinero(r.salario_base)}`,
                  Number(r.horas_clase) ? `${r.horas_clase} horas` : '',
                  Number(r.monto_extra) ? `Extra: ${dinero(r.monto_extra)}` : '',
                  r.observaciones
                ]
                  .filter(Boolean)
                  .join('. ') || 'Sin detalle'}
              </span>
            )
          }
        ]
      : []),
    {
      key: 'actions',
      label: '',
      render: (r: Pago) =>
        r.recibo_id ? (
          <>
            {verRecibo(r.recibo_id, `${persona(r)}, ${concepto(r)}`)}
            <button
              type="button"
              className="enlace enlace-rojo"
              aria-label={`Anular recibo de ${persona(r)}, ${concepto(r)}`}
              onClick={() => {
                setAnular(r);
                setMotivo('');
                setFormError('');
              }}
            >
              Anular
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn-secondary min-h-11! px-3!"
              onClick={() => {
                setPayment(r);
                setPaymentDate(r.fecha_pago?.slice(0, 10) || hoy());
                setDatos({ ...datosPago, pagador: r.apoderado || '' });
                setFormError('');
              }}
            >
              {r.estado === 'pagado' ? 'Emitir recibo' : 'Registrar pago'}
            </button>
            <button type="button" disabled={loadingLists || !!listError} className="enlace" onClick={() => abrir(r)}>
              Editar
            </button>
            <button type="button" className="enlace enlace-rojo" onClick={() => setDeleteId(r.id)}>
              Eliminar
            </button>
          </>
        )
    }
  ];
  return (
    <div className="space-y-4">
      <PageHeading
        title="Pagos"
        description="Consulta matrículas, mensualidades y pagos de profesores por separado."
        principal={
          <button
            type="button"
            disabled={loadingLists || !!listError}
            className="btn-primary"
            onClick={() => abrir()}
          >
            {loadingLists ? (
              <Guardando texto="Cargando listas…" />
            ) : tab === 'sueldos' ? (
              'Registrar pago'
            ) : (
              'Nuevo concepto'
            )}
          </button>
        }
      />
      <div className="space-y-4">
          <div className="mov-pestanas">
            <MarcaPestana />
            {(['matriculas', 'mensualidades', 'sueldos'] as Tab[]).map((t) => (
              <button
                key={t}
                disabled={saving}
                onClick={() => cambiarTab(t)}
                aria-pressed={tab === t}
              >
                {t === 'matriculas'
                  ? 'Matrículas'
                  : t === 'mensualidades'
                    ? 'Mensualidades'
                    : 'Pagos de profesores'}
              </button>
            ))}
          </div>
        <p className="text-gray-500">
          {tab === 'matriculas'
            ? 'Un pago de matrícula por alumno y periodo académico, independiente de los cursos y las mensualidades.'
            : tab === 'mensualidades'
              ? 'Una mensualidad por alumno, periodo académico y mes/año.'
              : 'Profesor, mes/año y monto: el registro confirma el pago con la fecha de hoy.'}
        </p>
        {listError && (
          <p role="alert" className="text-red-600">
            No se pudieron cargar las listas: {listError}. Recarga para reintentar.
          </p>
        )}
        <div className="filtros">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={`Buscar ${tab === 'sueldos' ? 'profesor' : 'alumno'} o n.º de recibo`}
          />
          <Opciones
            nombre="Estado"
            opciones={['', ...estados, 'anulado']}
            valor={estado}
            onChange={(e) => {
              setEstado(e);
              setPage(1);
            }}
          />
          {tab !== 'matriculas' && !verAnulados && (
            <>
              <select
                aria-label="Mes"
                className="input-field"
                value={mes}
                onChange={(e) => {
                  setMes(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todos los meses</option>
                {meses.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <input
                aria-label="Año"
                type="number"
                min="1901"
                max="2155"
                className="input-field sm:w-28!"
                value={año}
                onChange={(e) => {
                  setAño(e.target.value);
                  setPage(1);
                }}
              />
            </>
          )}
        </div>
      </div>
      {error ? (
        <ErrorCarga detalle={error} onReintentar={() => setReload((v) => v + 1)} />
      ) : (
        <>
          {verAnulados ? (
            <p className="text-gray-500">Recibos anulados de todos los meses. Su número no se vuelve a usar.</p>
          ) : (
            <section aria-label={`Resumen de ${labels[tab].toLowerCase()} con los filtros elegidos`}>
              {loading && !resumen.length ? (
                <EsqueletoLineas lineas={3} texto="Cargando el resumen" />
              ) : (
                <div>
                  <StatCard title="Importe registrado" value={dinero(sum('total_mes'))} />
                  <StatCard title={`Pagado (${sum('pagados')})`} value={dinero(sum('total_pagado'))} tono="bien" />
                  <StatCard
                    title={`Pendiente o vencido (${sum('pendientes')})`}
                    value={dinero(sum('total_pendiente'))}
                    tono={sum('pendientes') ? 'alerta' : undefined}
                  />
                </div>
              )}
            </section>
          )}
          <DataTable
            columns={verAnulados ? columnasAnulados : columns}
            data={data}
            isLoading={loading}
            page={page}
            total={total}
            totalPages={pages}
            onPageChange={setPage}
            emptyMessage="No hay pagos para los filtros actuales"
          />
          {tab === 'mensualidades' && !loading && !verAnulados && (
            <section className="card">
              <h2 className="mb-3">Alumnos con mensualidades pendientes o vencidas</h2>
              {deudas.length ? (
                <div className="filas">
                  {deudas.map((a) => (
                    <div
                      key={a.alumno_id}
                      className="fila justify-between"
                    >
                      <span>
                        {a.alumno_nombre} {a.alumno_apellido} ({a.codigo_alumno})
                      </span>
                      <span>
                        {a.mensualidades_pendientes} mensualidades, {dinero(a.total_deuda)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500">Sin deudas para los filtros actuales.</p>
              )}
            </section>
          )}
        </>
      )}
      <Modal
        isOpen={show}
        onClose={() => {
          if (!saving) setShow(false);
        }}
        title={`${editing ? 'Editar' : 'Registrar'} ${labels[tab].toLowerCase()}`}
        size="md"
      >
        <form onSubmit={submit} className="space-y-4">
          <label className="block font-semibold">
            {tab === 'sueldos' ? 'Profesor' : 'Alumno'}
            <select
              required
              className="input-field mt-1"
              value={form.persona}
              disabled={tab === 'matriculas' && !!editing}
              onChange={(e) =>
                setForm({
                  ...form,
                  persona: e.target.value,
                  matricula: '',
                  ...(tab === 'matriculas' ? { periodo: '' } : {})
                })
              }
            >
              <option value="">Seleccionar…</option>
              {(tab === 'sueldos' ? profesores : alumnos).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} {p.apellido}
                  {p.codigo_alumno ? ` (${p.codigo_alumno})` : ''}
                  {tab === 'sueldos' && p.activo === 0 ? ' (inactivo)' : ''}
                </option>
              ))}
            </select>
          </label>
          {tab === 'mensualidades' && (
            <label className="block font-semibold">
              Periodo académico
              <select
                required
                className="input-field mt-1"
                value={form.periodo}
                onChange={(e) => setForm({ ...form, periodo: e.target.value })}
              >
                <option value="">Seleccionar…</option>
                {periodos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}
          {tab === 'matriculas' && (
            <div className="space-y-2">
              <label className="block font-semibold">
                Matrícula académica
                <select
                  required
                  disabled={loadingMatriculas || !form.persona || !!editing}
                  className="input-field mt-1"
                  value={form.matricula}
                  onChange={(e) => setForm({ ...form, matricula: e.target.value })}
                >
                  <option value="">Seleccionar matrícula…</option>
                  {matriculaOptions.map((m) => (
                    <option key={m.periodoId} value={m.id}>
                      {m.periodo}, {m.grados || 'Sin grado registrado'}
                    </option>
                  ))}
                </select>
              </label>
              {loadingMatriculas && <EsqueletoLineas lineas={1} texto="Cargando matrículas" />}
              {matriculaError && (
                <p role="alert" className="text-red-600">
                  {matriculaError}
                </p>
              )}
              {matriculaElegida && (
                <p className="text-sm text-gray-600">
                  Periodo: {matriculaElegida.periodo}. Grado:{' '}
                  {matriculaElegida.grados || 'Sin grado registrado'}. Un pago por alumno y periodo,
                  independiente del número de cursos.
                </p>
              )}
            </div>
          )}
          {tab !== 'matriculas' && (
            <label className="block font-semibold">
              Mes y año
              <input
                required
                type="month"
                min="1901-01"
                max="2155-12"
                className="input-field mt-1"
                value={form.mensual}
                onChange={(e) => setForm({ ...form, mensual: e.target.value })}
              />
            </label>
          )}
          <label className="block font-semibold">
            Monto (S/)
            <input
              required
              type="number"
              min="0"
              max="99999999.99"
              step="0.01"
              className="input-field mt-1"
              value={form.monto}
              onChange={(e) => setForm({ ...form, monto: e.target.value })}
            />
          </label>
          {tab !== 'sueldos' && (
            <>
              <label className="block font-semibold">
                Estado
                <select
                  className="input-field mt-1"
                  value={form.estado}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      estado: e.target.value,
                      fecha: e.target.value === 'pagado' ? form.fecha || hoy() : ''
                    })
                  }
                >
                  {estados.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {form.estado === 'pagado' && (
                <label className="block font-semibold">
                  Fecha de pago
                  <input
                    required
                    type="date"
                    className="input-field mt-1"
                    value={form.fecha}
                    onChange={(e) => setForm({ ...form, fecha: e.target.value })}
                  />
                </label>
              )}
            </>
          )}
          {conRecibo && <CamposRecibo datos={datos} onChange={setDatos} conPagador={tab !== 'sueldos'} />}
          {tab === 'sueldos' && (
            <p className="text-sm text-gray-500">
              {editing
                ? `Estado: ${editing.estado}. Fecha: ${editing.fecha_pago?.slice(0, 10) || 'sin pago registrado'}.`
                : 'Se registrará como pagado con la fecha de hoy.'}
            </p>
          )}
          {formError && (
            <p role="alert" className="text-red-600">
              {formError}
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button type="button" disabled={saving} className="btn-secondary" onClick={() => setShow(false)}>
              Cancelar
            </button>
            <button
              disabled={
                saving ||
                loadingLists ||
                !!listError ||
                (tab === 'matriculas' && (loadingMatriculas || !!matriculaError))
              }
              className="btn-primary"
            >
              {saving ? <Guardando /> : conRecibo ? 'Registrar y ver recibo' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>
      <Modal
        isOpen={!!payment}
        onClose={() => {
          if (!saving) setPayment(null);
        }}
        title={payment?.estado === 'pagado' ? 'Emitir recibo' : 'Registrar pago'}
      >
        <form onSubmit={pagar} className="space-y-4">
          {payment && (
            <p>
              <strong className="block">{persona(payment)}</strong>
              {labels[tab]}, {tab === 'matriculas' ? payment.periodo : concepto(payment)}:{' '}
              {dinero(tab === 'sueldos' ? payment.monto_total : payment.monto)}
            </p>
          )}
          <label className="block font-semibold">
            Fecha de pago
            <input
              required
              type="date"
              className="input-field mt-1"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
            />
          </label>
          <CamposRecibo datos={datos} onChange={setDatos} conPagador={tab !== 'sueldos'} />
          {formError && (
            <p role="alert" className="text-red-600">
              {formError}
            </p>
          )}
          <div className="form-actions">
            <button type="button" disabled={saving} className="btn-secondary" onClick={() => setPayment(null)}>
              Cancelar
            </button>
            <button disabled={saving} className="btn-primary">
              {saving ? (
                <Guardando texto="Registrando…" />
              ) : payment?.estado === 'pagado' ? (
                'Emitir y ver recibo'
              ) : (
                'Registrar y ver recibo'
              )}
            </button>
          </div>
        </form>
      </Modal>
      <Modal
        isOpen={!!anular}
        onClose={() => {
          if (!saving) setAnular(null);
        }}
        title={`Anular recibo ${anular?.recibo_numero}`}
      >
        <form onSubmit={confirmarAnulacion} className="space-y-4">
          {anular && (
            <p className="font-bold">
              {persona(anular)}, {concepto(anular)},{' '}
              {dinero(tab === 'sueldos' ? anular.monto_total : anular.monto)}
            </p>
          )}
          <p className="text-gray-500">
            El recibo no se borra: queda guardado como anulado, con el motivo y tu nombre. El pago vuelve a estar
            pendiente.
          </p>
          <div className="space-y-1">
            <p className="font-semibold">Motivo</p>
            <Opciones nombre="Motivo" opciones={motivos} valor={motivo} onChange={(m) => (setMotivo(m), setFormError(''))} />
          </div>
          {formError && (
            <p role="alert" className="text-red-600 dark:text-red-300">
              {formError}
            </p>
          )}
          <div className="form-actions">
            <button type="button" disabled={saving} className="btn-secondary" onClick={() => setAnular(null)}>
              Cancelar
            </button>
            <button disabled={saving} className="btn-danger">
              {saving ? <Guardando texto="Anulando…" /> : 'Anular recibo'}
            </button>
          </div>
        </form>
      </Modal>
      <ReciboModal
        admin
        id={recibo?.id ?? null}
        mensaje={recibo?.mensaje}
        constancia={tab === 'sueldos'}
        onClose={() => setRecibo(null)}
      />
      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => {
          if (!saving) setDeleteId(null);
        }}
        onConfirm={eliminar}
        isLoading={saving}
        title="Eliminar pago"
        message="¿Eliminar este registro de pago?"
      />
    </div>
  );
}
