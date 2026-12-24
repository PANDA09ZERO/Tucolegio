import { useState } from 'react';
import { BellRing } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePush } from '../../hooks/usePush';

/** Avisos con el celular bloqueado. `soloInvitar`: desaparece una vez activados. */
export default function AvisosCelularCard({ soloInvitar = false }: { soloInvitar?: boolean }) {
  const { estado, activar, desactivar } = usePush();
  const [ocupado, setOcupado] = useState(false);
  if (estado === 'cargando' || estado === 'no-disponible' || (soloInvitar && estado !== 'apagado')) return null;
  const cambiar = async () => {
    setOcupado(true);
    try {
      if (estado === 'activo') {
        await desactivar();
        toast.success('Avisos desactivados en este equipo');
      } else if (await activar()) toast.success('Avisos activados en este equipo');
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'No se pudieron activar los avisos en este equipo');
    } finally {
      setOcupado(false);
    }
  };
  return (
    <section className="card flex flex-wrap items-center justify-between gap-3" aria-labelledby="avisos-celular">
      <div className="flex min-w-0 items-start gap-3">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary-600 dark:text-gray-300" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="avisos-celular" className="font-semibold">
            Avisos con el celular bloqueado
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {estado === 'bloqueado'
              ? 'Este navegador los tiene bloqueados. Permite las notificaciones de esta página en los ajustes del navegador y vuelve a entrar.'
              : estado === 'activo'
                ? 'Activados en este equipo. El aviso no muestra nombres ni notas en la pantalla bloqueada.'
                : 'Te avisamos aunque no tengas la app abierta. No se muestran nombres ni notas.'}
          </p>
        </div>
      </div>
      {estado !== 'bloqueado' && (
        <button
          type="button"
          className={estado === 'activo' ? 'btn-secondary' : 'btn-primary'}
          disabled={ocupado}
          onClick={() => void cambiar()}
        >
          {estado === 'activo' ? 'Desactivar avisos' : 'Activar avisos'}
        </button>
      )}
    </section>
  );
}
