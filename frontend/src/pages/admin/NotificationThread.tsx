import { EsqueletoLineas } from '../../components/ui/Esqueletos';
import { ErrorCarga, Guardando } from '../../components/ui/KipuCargando';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { notificacionesApi } from '../../api/endpoints';

type Respuesta = {
  id: number;
  mensaje: string;
  created_at: string;
  usuario_id: number;
  nombre: string;
  apellido: string;
  rol: string;
};
type Thread = {
  notificacion: {
    id: number;
    titulo: string;
    mensaje: string;
    link?: string | null;
    usuario_id: number | null;
    usuario_nombre?: string;
    usuario_apellido?: string;
    created_at: string;
  };
  respuestas: Respuesta[];
};

const ROLES: Record<string, string> = {
  administrador: 'Administración',
  profesor: 'Profesor',
  alumno: 'Alumno',
  apoderado: 'Apoderado'
};
const MAX = 2000;
const fecha = (value: string) =>
  new Date(value).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' });

/** Mensaje original y conversación de una notificación, con el formulario para responder. */
export default function NotificationThread({
  id,
  currentUserId,
  onChanged
}: {
  id: number;
  currentUserId?: number;
  onChanged: () => void;
}) {
  const [thread, setThread] = useState<Thread | null>(null);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const res = await notificacionesApi.getRespuestas(id);
      setThread(res.data.data);
      onChanged();
    } catch (error: any) {
      setLoadError(error.response?.data?.message || 'No se pudo abrir la conversación');
    }
  }, [id, onChanged]);

  useEffect(() => {
    void load();
  }, [load]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const mensaje = text.trim();
    if (!mensaje) {
      setSendError('Escribe tu respuesta.');
      return;
    }
    if (sending) return;
    setSending(true);
    setSendError('');
    try {
      await notificacionesApi.responder(id, mensaje);
      setText('');
      await load();
    } catch (error: any) {
      setSendError(error.response?.data?.message || 'No se pudo enviar la respuesta');
    } finally {
      setSending(false);
    }
  };

  if (loadError)
    return (
      <ErrorCarga dentro detalle={loadError} onReintentar={() => void load()} />
    );
  if (!thread)
    return (
      <EsqueletoLineas texto="Cargando la conversación" />
    );

  const { notificacion, respuestas } = thread;
  const canReply = notificacion.usuario_id !== null;
  return (
    <div className="space-y-4">
      <section aria-label="Mensaje original" className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
        <p className="whitespace-pre-wrap ">{notificacion.mensaje}</p>
        <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
          {fecha(notificacion.created_at)}
          {notificacion.usuario_nombre
            ? `, para ${notificacion.usuario_nombre} ${notificacion.usuario_apellido}`
            : ''}
        </p>
        {/* Avisos automáticos (alertas, incidencias) enlazan al detalle dentro del sistema. */}
        {notificacion.link?.startsWith('/') && !notificacion.link.startsWith('//') && (
          <Link
            to={notificacion.link}
            className="enlace mt-1 px-0!"
          >
            Ir al detalle
          </Link>
        )}
      </section>

      <section aria-label="Respuestas">
        {!respuestas.length ? (
          <p className="text-sm text-gray-500 dark:text-gray-400">Aún no hay respuestas.</p>
        ) : (
          <ol className="space-y-2">
            {respuestas.map((r) => {
              const own = r.usuario_id === currentUserId;
              return (
                <li
                  key={r.id}
                  className={`rounded-lg p-3 ${own ? 'bg-primary-50' : 'bg-gray-50'}`}
                >
                  <p className="text-sm font-semibold text-gray-500">
                    {own ? 'Tú' : `${r.nombre} ${r.apellido}`}, {(ROLES[r.rol] || r.rol).toLowerCase()}. {fecha(r.created_at)}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap ">{r.mensaje}</p>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {canReply ? (
        <form onSubmit={submit} className="space-y-2">
          <label htmlFor={`reply-${id}`} className="block font-semibold">
            Tu respuesta
          </label>
          <textarea
            id={`reply-${id}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={MAX}
            rows={3}
            className="input-field"
            placeholder="Escribe tu respuesta"
          />
          {sendError && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {sendError}
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm text-gray-500">
              {text.length}/{MAX}
            </span>
            <button type="submit" disabled={sending} className="btn-primary">
              
              {sending ? <Guardando texto="Enviando…" /> : 'Enviar respuesta'}
            </button>
          </div>
        </form>
      ) : (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Esta notificación no tiene destinatario, así que no admite respuestas.
        </p>
      )}
    </div>
  );
}
