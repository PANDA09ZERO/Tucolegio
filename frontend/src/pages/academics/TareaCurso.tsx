import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { tareasApi, type TareaCursoItem } from '../../api/endpoints';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

const hoyLima = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
// Mañana; si cae sábado o domingo, el lunes siguiente.
function proximoDia() {
  const d = new Date(`${hoyLima()}T00:00:00Z`);
  do d.setUTCDate(d.getUTCDate() + 1);
  while ([0, 6].includes(d.getUTCDay()));
  return d.toISOString().slice(0, 10);
}
const fechaCorta = (iso: string) => iso.split('-').reverse().join('/');

export default function TareaCurso({
  ofertaId,
  fin,
  soloLectura
}: {
  ofertaId: number;
  fin?: string;
  soloLectura: boolean;
}) {
  const [tareas, setTareas] = useState<TareaCursoItem[] | null>(null);
  const [error, setError] = useState('');
  const [texto, setTexto] = useState('');
  const [fecha, setFecha] = useState(proximoDia);
  const [avisar, setAvisar] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [borrar, setBorrar] = useState<TareaCursoItem | null>(null);
  const cargar = useCallback(() => {
    setError('');
    return tareasApi
      .deOferta(ofertaId)
      .then((r) => setTareas(r.data.data || []))
      .catch((e) => setError(e.response?.data?.message || 'No se pudieron cargar las tareas'));
  }, [ofertaId]);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  const publicar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    try {
      await tareasApi.crear(ofertaId, { texto: texto.trim(), fecha_entrega: fecha, avisar });
      toast.success(avisar ? 'Tarea publicada y familias avisadas' : 'Tarea publicada');
      setTexto('');
      await cargar();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'No se pudo publicar la tarea');
    } finally {
      setGuardando(false);
    }
  };
  const eliminar = async () => {
    if (!borrar || guardando) return;
    setGuardando(true);
    try {
      await tareasApi.eliminar(ofertaId, borrar.id);
      toast.success('Tarea eliminada');
      setBorrar(null);
      await cargar();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'No se pudo eliminar la tarea');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section className="card space-y-4" aria-labelledby="tarea-titulo">
      <div>
        <h2 id="tarea-titulo" className="font-semibold">
          Para mañana
        </h2>
        <p className="text-sm text-gray-500">
          Los alumnos y sus familias lo verán en su inicio hasta el día de la entrega.
        </p>
      </div>
      {!soloLectura && (
        <form onSubmit={publicar} className="space-y-3">
          <label className="block text-sm font-medium">
            ¿Qué deben traer o hacer?
            <textarea
              className="input-field mt-1"
              rows={3}
              maxLength={500}
              required
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
          </label>
          <label className="block text-sm font-medium sm:max-w-xs">
            Para el
            <input
              type="date"
              className="input-field mt-1"
              required
              min={hoyLima()}
              max={fin}
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
            />
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={avisar}
              onChange={(e) => setAvisar(e.target.checked)}
            />
            Avisar también con una notificación a alumnos y familias
          </label>
          <button type="submit" className="btn-primary" disabled={guardando || !texto.trim()}>
            {guardando && !borrar ? 'Publicando…' : 'Publicar tarea'}
          </button>
        </form>
      )}
      {error ? (
        <p role="alert" className="text-red-700 dark:text-red-300">
          {error}
          <button type="button" className="btn-secondary ml-3" onClick={() => void cargar()}>
            Reintentar
          </button>
        </p>
      ) : !tareas ? (
        <p role="status" className="text-sm text-gray-500">
          Cargando tareas…
        </p>
      ) : !tareas.length ? (
        <p className="text-sm text-gray-500">Este curso no tiene tareas publicadas.</p>
      ) : (
        <ul className="divide-y divide-gray-200 dark:divide-gray-700" aria-label="Tareas publicadas">
          {tareas.map((t) => (
            <li key={t.id} className="flex items-start justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">Para el {fechaCorta(t.fecha_entrega)}</p>
                <p className="whitespace-pre-line break-words">{t.texto}</p>
              </div>
              {!soloLectura && (
                <button
                  type="button"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950"
                  aria-label={`Eliminar la tarea: ${t.texto}`}
                  onClick={() => setBorrar(t)}
                >
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        isOpen={!!borrar}
        onClose={() => setBorrar(null)}
        onConfirm={() => void eliminar()}
        title="Eliminar tarea"
        message="Dejará de verse en el inicio de los alumnos y sus familias. Las notificaciones ya enviadas no se borran."
        isLoading={guardando}
      />
    </section>
  );
}
