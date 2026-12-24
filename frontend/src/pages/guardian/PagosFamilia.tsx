import ReciboModal from '../../components/recibos/ReciboModal';
import { useReciboAbierto } from '../../components/recibos/recibo';
import { mayuscula } from '../../utils/saludo';
import { KipuEstados, type Hilo } from '../../components/ui/kipu';
import StatCard from '../../components/ui/StatCard';
import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import { fechaFamilia, type DetalleFamilia } from './familia';

const dinero = (v: number) => `S/ ${v.toFixed(2)}`;
const estados = {
  pagado: ['success', 'Pagado'],
  pendiente: ['warning', 'Pendiente'],
  vencido: ['danger', 'Vencido'],
  descuento: ['info', 'Con descuento']
} as const;

const hilos: Record<string, Hilo> = {
  pagado: 'celeste',
  pendiente: 'ocre',
  vencido: 'rojo',
  descuento: 'petroleo'
};

export default function PagosFamilia({ data }: { data: DetalleFamilia }) {
  const { recibo, abrir, cerrar } = useReciboAbierto();
  const cobros = [
    ...(data.pago_matricula ? [{ ...data.pago_matricula, id: 'matricula', concepto: 'Matrícula' }] : []),
    ...data.mensualidades.map((m) => ({ ...m, id: `mes-${m.id}`, concepto: `${m.mes} ${m.año}` }))
  ];
  const suma = (...cuales: string[]) =>
    cobros.filter((c) => cuales.includes(c.estado)).reduce((n, c) => n + Number(c.monto), 0);
  return (
    <section className="space-y-4">
      <h2>Pagos del periodo</h2>
      <p className="text-gray-500">
        Aquí ves tus pagos y sus recibos. Para pagar o corregir un dato, comunícate con administración.
      </p>
      {data.mensualidades.length > 0 && (
        <div className="panel-kipu">
          <KipuEstados
            cuerdas={data.mensualidades.map((m) => ({
              texto: `${mayuscula(m.mes).slice(0, 3)} ${m.año}`,
              nota: estados[m.estado][1],
              nudos: [{ hilo: hilos[m.estado], texto: estados[m.estado][1].toLowerCase() }]
            }))}
          />
        </div>
      )}
      <div>
        <StatCard title="Pagado" value={dinero(suma('pagado'))} tono="bien" />
        <StatCard
          title="Pendiente o vencido"
          value={dinero(suma('pendiente', 'vencido'))}
          tono={suma('pendiente', 'vencido') ? 'alerta' : undefined}
        />
      </div>
      <DataTable
        data={cobros}
        columns={[
          { key: 'concepto', label: 'Concepto' },
          { key: 'monto', label: 'Importe', summary: true, render: (r) => dinero(Number(r.monto)) },
          {
            key: 'estado',
            label: 'Estado',
            summary: true,
            render: (r) => <Badge variant={estados[r.estado][0]}>{estados[r.estado][1]}</Badge>
          },
          {
            key: 'fecha_pago',
            label: 'Fecha de pago',
            render: (r) => (r.fecha_pago ? fechaFamilia(r.fecha_pago) : 'Sin pagar')
          },
          { key: 'recibo_numero', label: 'Número', render: (r) => r.recibo_numero || 'Sin recibo' },
          {
            key: 'actions',
            label: '',
            render: (r) =>
              r.recibo_id && (
                <button
                  type="button"
                  className="btn-secondary min-h-11! px-3!"
                  aria-label={`Ver recibo de ${r.concepto}`}
                  onClick={() => abrir(r.recibo_id)}
                >
                  Ver recibo
                </button>
              )
          }
        ]}
        emptyMessage="El colegio no ha registrado cobros en este periodo"
      />
      <ReciboModal id={recibo} onClose={cerrar} />
    </section>
  );
}
