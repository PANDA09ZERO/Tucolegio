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

export default function PagosFamilia({ data }: { data: DetalleFamilia }) {
  const cobros = [
    ...(data.pago_matricula ? [{ ...data.pago_matricula, id: 'matricula', concepto: 'Matrícula' }] : []),
    ...data.mensualidades.map((m) => ({ ...m, id: `mes-${m.id}`, concepto: `${m.mes} ${m.año}` }))
  ];
  const suma = (...cuales: string[]) =>
    cobros.filter((c) => cuales.includes(c.estado)).reduce((n, c) => n + Number(c.monto), 0);
  return (
    <section className="space-y-3">
      <h2 className="font-semibold">Pagos del periodo</h2>
      <p className="text-sm text-gray-500">
        Aquí solo se consultan. Para pagar o corregir un dato, comunícate con administración.
      </p>
      <dl className="grid grid-cols-2 gap-3">
        <div className="card">
          <dt className="text-sm text-gray-500">Pagado</dt>
          <dd className="text-xl font-semibold tabular-nums">{dinero(suma('pagado'))}</dd>
        </div>
        <div className="card">
          <dt className="text-sm text-gray-500">Pendiente o vencido</dt>
          <dd className="text-xl font-semibold tabular-nums">{dinero(suma('pendiente', 'vencido'))}</dd>
        </div>
      </dl>
      <DataTable
        data={cobros}
        columns={[
          { key: 'concepto', label: 'Concepto' },
          { key: 'monto', label: 'Importe', render: (r) => dinero(Number(r.monto)) },
          {
            key: 'estado',
            label: 'Estado',
            render: (r) => <Badge variant={estados[r.estado][0]}>{estados[r.estado][1]}</Badge>
          },
          {
            key: 'fecha_pago',
            label: 'Fecha de pago',
            render: (r) => (r.fecha_pago ? fechaFamilia(r.fecha_pago) : 'Sin pagar')
          }
        ]}
        emptyMessage="El colegio no ha registrado cobros en este periodo"
      />
    </section>
  );
}
