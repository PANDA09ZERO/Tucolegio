import { useEffect, useState } from 'react';
import axios from 'axios';
import { recibosApi } from '../../api/endpoints';
import ReciboModal from '../../components/recibos/ReciboModal';
import { useReciboAbierto } from '../../components/recibos/recibo';
import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import { ErrorCarga } from '../../components/ui/KipuCargando';
import PageHeading from '../../components/ui/PageHeading';
import StatCard from '../../components/ui/StatCard';
import { useActualizar } from '../../hooks/useMovimiento';
import { mayuscula } from '../../utils/saludo';

const formato = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', year: 'numeric' });
const fecha = (iso?: string | null) => (iso ? formato.format(new Date(`${iso}T12:00:00`)) : 'Sin fecha');
const MESES = 'Enero Febrero Marzo Abril Mayo Junio Julio Agosto Septiembre Octubre Noviembre Diciembre'.split(' ');

/** Lo que el colegio le pagó al profesor, con la constancia de cada mes. */
export default function PagosProfesorPage() {
  const { recibo, abrir, cerrar } = useReciboAbierto();
  const [pagos, setPagos] = useState<any[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  useActualizar(() => setReload((n) => n + 1));
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    recibosApi
      .getMisPagos()
      .then((r) => {
        if (active) setPagos(r.data.data || []);
      })
      .catch((e) => {
        if (active)
          setError((axios.isAxiosError(e) && e.response?.data?.message) || 'No se pudo conectar con el servidor');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);
  const ultimo = pagos[0];
  return (
    <div className="space-y-6">
      <PageHeading title="Mis pagos" description="Lo que el colegio te pagó y la constancia de cada mes." />
      {error ? (
        <ErrorCarga detalle={error} onReintentar={() => setReload((n) => n + 1)} />
      ) : (
        <>
          {ultimo && (
            <div>
              <StatCard title="Último mes pagado" value={mayuscula(ultimo.mes)} tono="bien" />
              <StatCard title="Fecha del último pago" value={fecha(ultimo.fecha_pago)} />
              <StatCard title="Próximo mes" value={MESES[(MESES.indexOf(ultimo.mes) + 1) % 12]} />
            </div>
          )}
          <DataTable
            data={pagos}
            isLoading={loading}
            emptyMessage="El colegio todavía no registró pagos a tu nombre"
            columns={[
              { key: 'mes', label: 'Mes', render: (r) => `${r.mes} ${r.año}` },
              { key: 'monto', label: 'Monto', summary: true, render: (r) => `S/ ${Number(r.monto).toFixed(2)}` },
              { key: 'estado', label: 'Estado', render: () => <Badge variant="success">Pagado</Badge> },
              { key: 'fecha_pago', label: 'Fecha de pago', render: (r) => fecha(r.fecha_pago) },
              { key: 'recibo_numero', label: 'Número', render: (r) => r.recibo_numero || 'Sin constancia' },
              {
                key: 'actions',
                label: '',
                render: (r) =>
                  r.recibo_id && (
                    <button
                      type="button"
                      className="btn-secondary min-h-11! px-3!"
                      aria-label={`Ver constancia de ${r.mes} ${r.año}`}
                      onClick={() => abrir(r.recibo_id)}
                    >
                      Ver constancia
                    </button>
                  )
              }
            ]}
          />
          <p className="text-gray-500">
            Solo tú y administración pueden ver estos pagos. Si un dato está mal, habla con administración.
          </p>
        </>
      )}
      <ReciboModal constancia id={recibo} onClose={cerrar} />
    </div>
  );
}
