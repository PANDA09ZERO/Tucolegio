import AvisosCelularCard from '../../components/ui/AvisosCelularCard';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Check, Trash2, Plus, Send, MessageSquare, Volume2, VolumeX } from 'lucide-react';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/ui/Modal';
import Badge from '../../components/ui/Badge';
import SearchInput from '../../components/ui/SearchInput';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import { notificacionesApi } from '../../api/endpoints';
import { usePagination } from '../../hooks/usePagination';
import { useDebounce } from '../../hooks/useDebounce';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import RecipientPicker, { type Recipient } from './RecipientPicker';
import NotificationThread from './NotificationThread';
import { useNotifications } from '../../context/NotificationsContext';

export default function NotificacionesPage() {
  const { user } = useAuth();
  const { refresh, soundEnabled, setSoundEnabled } = useNotifications();
  const [thread, setThread] = useState<{ id: number; titulo: string } | null>(null);
  const [notificaciones, setNotificaciones] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search);
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroLeida, setFiltroLeida] = useState('');
  const { page, totalPages, total, updateFromResponse, setPage } = usePagination();
  const [showModal, setShowModal] = useState(false);
  const [showMassiveModal, setShowMassiveModal] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  // Selección para eliminar varias a la vez (solo de la página que se está viendo).
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [formData, setFormData] = useState({
    titulo: '',
    mensaje: '',
    tipo: 'info',
    link: '',
    prioridad: 'normal'
  });
  const [recipient, setRecipient] = useState<Recipient | null>(null);
  const [recipientError, setRecipientError] = useState('');
  const [massiveData, setMassiveData] = useState({
    titulo: '',
    mensaje: '',
    tipo: 'info',
    link: '',
    prioridad: 'normal',
    rol_ids: [] as number[]
  });

  useEffect(() => {
    loadData();
  }, [page, debouncedSearch, filtroTipo, filtroLeida]);
  // Al abrir o responder una conversación se actualizan la lista y el contador del menú.
  const reloadRef = useRef<() => void>(() => {});
  const onThreadChanged = useCallback(() => {
    void refresh();
    reloadRef.current();
  }, [refresh]);

  const loadData = async (quiet = false) => {
    if (!quiet) setLoading(true);
    setLoadError('');
    try {
      const params: any = { page, limit: 20, search: debouncedSearch };
      if (filtroTipo) params.tipo = filtroTipo;
      if (filtroLeida) params.leida = filtroLeida;
      const res = await notificacionesApi.getAll(params);
      const rows = res.data.data || [];
      setNotificaciones(rows);
      // Conserva solo la selección de las que siguen en pantalla.
      setSelected((prev) => new Set(rows.map((n: any) => Number(n.id)).filter((id: number) => prev.has(id))));
      updateFromResponse(res.data.total || 0, res.data.totalPages || 1);
      void refresh();
    } catch (error: any) {
      setLoadError(error.response?.data?.message || 'No se pudieron cargar las notificaciones');
    } finally {
      setLoading(false);
    }
  };

  reloadRef.current = () => {
    void loadData(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient) {
      setRecipientError('Elige a la persona que recibirá la notificación.');
      return;
    }
    try {
      await notificacionesApi.create({ ...formData, usuario_id: recipient.id });
      toast.success(`Notificación enviada a ${recipient.nombre} ${recipient.apellido}`);
      setShowModal(false);
      resetForm();
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al crear notificación');
    }
  };

  const handleMassiveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await notificacionesApi.enviarMasiva(massiveData);
      toast.success('Notificación enviada masivamente');
      setShowMassiveModal(false);
      resetMassiveForm();
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al enviar notificación');
    }
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await notificacionesApi.marcarLeida(id);
      toast.success('Notificación marcada como leída');
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error');
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificacionesApi.marcarTodasLeidas();
      toast.success('Todas las notificaciones marcadas como leídas');
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error');
    }
  };

  const toggleSelected = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allSelected = notificaciones.length > 0 && notificaciones.every((n) => selected.has(Number(n.id)));
  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(notificaciones.map((n) => Number(n.id))));

  const handleBulkDelete = async () => {
    if (!selected.size || deletingBulk) return;
    setDeletingBulk(true);
    try {
      const res = await notificacionesApi.eliminarVarias([...selected]);
      toast.success(res.data.message || 'Notificaciones eliminadas');
      setSelected(new Set());
      setConfirmBulk(false);
      if (notificaciones.length === selected.size && page > 1) setPage(page - 1);
      else void loadData();
      void refresh();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'No se pudieron eliminar las notificaciones');
    } finally {
      setDeletingBulk(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await notificacionesApi.delete(deleteId);
      toast.success('Notificación eliminada');
      setDeleteId(null);
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error');
    }
  };

  const resetForm = () => {
    setFormData({ titulo: '', mensaje: '', tipo: 'info', link: '', prioridad: 'normal' });
    setRecipient(null);
    setRecipientError('');
  };

  const resetMassiveForm = () => {
    setMassiveData({ titulo: '', mensaje: '', tipo: 'info', link: '', prioridad: 'normal', rol_ids: [] });
  };

  const getTipoBadge = (tipo: string) => {
    switch (tipo) {
      case 'warning':
        return 'warning';
      case 'success':
        return 'success';
      case 'error':
        return 'danger';
      case 'alerta':
        return 'danger';
      default:
        return 'info';
    }
  };

  const getPrioridadBadge = (prioridad: string) => {
    switch (prioridad) {
      case 'baja':
        return 'default';
      case 'normal':
        return 'info';
      case 'alta':
        return 'warning';
      case 'urgente':
        return 'danger';
      default:
        return 'default';
    }
  };

  const columns = [
    {
      key: 'titulo',
      label: 'Título',
      render: (n: any) => (
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            className="h-5 w-5 shrink-0 rounded"
            checked={selected.has(Number(n.id))}
            onChange={() => toggleSelected(Number(n.id))}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Seleccionar: ${n.titulo}`}
          />
          {!n.leida && <span className="w-2 h-2 bg-blue-500 rounded-full" />}
          <span className={n.leida ? 'text-gray-500' : 'font-medium'}>{n.titulo}</span>
        </div>
      )
    },
    {
      key: 'mensaje',
      label: 'Mensaje',
      render: (n: any) => <span className="text-sm text-gray-600 whitespace-pre-wrap break-words">{n.mensaje}</span>
    },
    {
      key: 'tipo',
      label: 'Tipo',
      render: (n: any) => <Badge variant={getTipoBadge(n.tipo) as any}>{n.tipo}</Badge>
    },
    {
      key: 'prioridad',
      label: 'Prioridad',
      render: (n: any) => <Badge variant={getPrioridadBadge(n.prioridad) as any}>{n.prioridad}</Badge>
    },
    {
      key: 'usuario_nombre',
      label: 'Destinatario',
      render: (n: any) =>
        n.usuario_nombre ? `${n.usuario_nombre} ${n.usuario_apellido}` : 'Sin destinatario'
    },
    {
      key: 'respuestas',
      label: 'Respuestas',
      summary: true,
      render: (n: any) => (
        <span className="inline-flex flex-wrap items-center gap-2">
          {Number(n.respuestas)
            ? `${n.respuestas} ${Number(n.respuestas) === 1 ? 'respuesta' : 'respuestas'}`
            : 'Sin respuestas'}
          {user?.rol === 'administrador' && Number(n.respuesta_pendiente) === 1 && (
            <Badge variant="warning">Respuesta nueva</Badge>
          )}
        </span>
      )
    },
    { key: 'created_at', label: 'Fecha', render: (n: any) => new Date(n.created_at).toLocaleString() },
    {
      key: 'acciones',
      label: '',
      render: (n: any) => (
        <div className="flex flex-wrap gap-1">
          <button
            onClick={() => setThread({ id: n.id, titulo: n.titulo })}
            className="btn-secondary flex min-h-11 items-center gap-2 text-sm"
            aria-label={`Ver y responder: ${n.titulo}`}
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" /> Ver y responder
          </button>
          {!n.leida && (
            <button
              onClick={() => handleMarkAsRead(n.id)}
              className="p-1 text-green-600 hover:bg-green-50 rounded"
              title="Marcar como leída"
            >
              <Check className="w-4 h-4" />
            </button>
          )}
          <button onClick={() => setDeleteId(n.id)} className="p-1 text-red-600 hover:bg-red-50 rounded">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  if (loadError)
    return (
      <div className="card text-red-600" role="alert">
        {loadError}
        <button className="btn-secondary ml-3" onClick={() => void loadData()}>
          Reintentar
        </button>
      </div>
    );
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-gray-400" />
          <h1 className="text-lg font-semibold text-gray-900">Centro de Notificaciones</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {user?.rol === 'administrador' && (
            <>
              <button
                onClick={() => {
                  resetForm();
                  setShowModal(true);
                }}
                className="btn-secondary flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> Nueva
              </button>
              <button
                onClick={() => {
                  resetMassiveForm();
                  setShowMassiveModal(true);
                }}
                className="btn-primary flex items-center gap-2"
              >
                <Send className="w-4 h-4" /> Enviar Masiva
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            aria-pressed={soundEnabled}
            className="btn-secondary flex items-center gap-2"
            title="Suena un aviso al llegar notificaciones o respuestas nuevas"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}{' '}
            {soundEnabled ? 'Sonido activado' : 'Sonido desactivado'}
          </button>
          <button onClick={handleMarkAllAsRead} className="btn-secondary flex items-center gap-2">
            <Check className="w-4 h-4" /> Marcar todas como leídas
          </button>
        </div>
      </div>

      <AvisosCelularCard />

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Buscar notificación..."
            className="w-full sm:w-64"
          />
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="input-field w-40"
          >
            <option value="">Todos los tipos</option>
            <option value="info">Info</option>
            <option value="warning">Warning</option>
            <option value="success">Success</option>
            <option value="error">Error</option>
            <option value="alerta">Alerta</option>
          </select>
          <select
            value={filtroLeida}
            onChange={(e) => setFiltroLeida(e.target.value)}
            className="input-field w-40"
          >
            <option value="">Todos los estados</option>
            <option value="false">No leídas</option>
            <option value="true">Leídas</option>
          </select>
        </div>
      </div>

      {notificaciones.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-3"
          role="group"
          aria-label="Selección de notificaciones"
        >
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="h-5 w-5 rounded" checked={allSelected} onChange={toggleAll} />
            Seleccionar todas{notificaciones.length < total ? ' (de esta página)' : ''}
          </label>
          <button
            type="button"
            className="btn-danger flex min-h-11 items-center gap-2"
            disabled={!selected.size || deletingBulk}
            onClick={() => setConfirmBulk(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar seleccionadas
            {selected.size ? ` (${selected.size})` : ''}
          </button>
        </div>
      )}

      <DataTable
        columns={columns}
        data={notificaciones}
        page={page}
        totalPages={totalPages}
        total={total}
        onPageChange={setPage}
        isLoading={loading}
        emptyMessage="No hay notificaciones"
      />

      {/* Modal Nueva Notificación */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title="Nueva Notificación" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div role="group" aria-labelledby="recipient-label">
            <p
              className="block text-sm font-medium text-gray-700 dark:text-gray-200 mb-1"
              id="recipient-label"
            >
              Destinatario *
            </p>
            <RecipientPicker
              value={recipient}
              onChange={(r) => {
                setRecipient(r);
                setRecipientError('');
              }}
            />
            {recipientError && (
              <p className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                {recipientError}
              </p>
            )}
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Para avisar a todo un grupo usa “Enviar Masiva”.
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
            <input
              type="text"
              value={formData.titulo}
              onChange={(e) => setFormData({ ...formData, titulo: e.target.value })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mensaje *</label>
            <textarea
              value={formData.mensaje}
              onChange={(e) => setFormData({ ...formData, mensaje: e.target.value })}
              className="input-field"
              rows={3}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
              <select
                value={formData.tipo}
                onChange={(e) => setFormData({ ...formData, tipo: e.target.value })}
                className="input-field"
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="success">Success</option>
                <option value="error">Error</option>
                <option value="alerta">Alerta</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Prioridad</label>
              <select
                value={formData.prioridad}
                onChange={(e) => setFormData({ ...formData, prioridad: e.target.value })}
                className="input-field"
              >
                <option value="baja">Baja</option>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Link (opcional)</label>
            <input
              type="text"
              value={formData.link}
              onChange={(e) => setFormData({ ...formData, link: e.target.value })}
              className="input-field"
              placeholder="https://..."
            />
          </div>
          <div className="form-actions">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Enviar notificación
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Notificación Masiva */}
      <Modal
        isOpen={showMassiveModal}
        onClose={() => setShowMassiveModal(false)}
        title="Enviar Notificación Masiva"
        size="md"
      >
        <form onSubmit={handleMassiveSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Título *</label>
            <input
              type="text"
              value={massiveData.titulo}
              onChange={(e) => setMassiveData({ ...massiveData, titulo: e.target.value })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mensaje *</label>
            <textarea
              value={massiveData.mensaje}
              onChange={(e) => setMassiveData({ ...massiveData, mensaje: e.target.value })}
              className="input-field"
              rows={3}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
              <select
                value={massiveData.tipo}
                onChange={(e) => setMassiveData({ ...massiveData, tipo: e.target.value })}
                className="input-field"
              >
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="success">Success</option>
                <option value="error">Error</option>
                <option value="alerta">Alerta</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Prioridad</label>
              <select
                value={massiveData.prioridad}
                onChange={(e) => setMassiveData({ ...massiveData, prioridad: e.target.value })}
                className="input-field"
              >
                <option value="baja">Baja</option>
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Roles Destinatarios *</label>
            <div className="space-y-2">
              {[1, 2, 3, 4].map((rol) => (
                <label key={rol} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={massiveData.rol_ids.includes(rol)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setMassiveData({ ...massiveData, rol_ids: [...massiveData.rol_ids, rol] });
                      } else {
                        setMassiveData({
                          ...massiveData,
                          rol_ids: massiveData.rol_ids.filter((r) => r !== rol)
                        });
                      }
                    }}
                    className="rounded"
                  />
                  <span className="text-sm">
                    {rol === 1
                      ? 'Administradores'
                      : rol === 2
                        ? 'Profesores'
                        : rol === 3
                          ? 'Alumnos'
                          : 'Apoderados'}
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Link (opcional)</label>
            <input
              type="text"
              value={massiveData.link}
              onChange={(e) => setMassiveData({ ...massiveData, link: e.target.value })}
              className="input-field"
              placeholder="https://..."
            />
          </div>
          <div className="form-actions">
            <button type="button" onClick={() => setShowMassiveModal(false)} className="btn-secondary">
              Cancelar
            </button>
            <button type="submit" className="btn-primary">
              Enviar Masivamente
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={thread !== null}
        onClose={() => setThread(null)}
        title={thread?.titulo || 'Conversación'}
        size="md"
      >
        {thread && <NotificationThread id={thread.id} currentUserId={user?.id} onChanged={onThreadChanged} />}
      </Modal>

      <ConfirmDialog
        isOpen={confirmBulk}
        onClose={() => {
          if (!deletingBulk) setConfirmBulk(false);
        }}
        onConfirm={handleBulkDelete}
        isLoading={deletingBulk}
        title="Eliminar notificaciones"
        message={`Se eliminarán ${selected.size} ${selected.size === 1 ? 'notificación' : 'notificaciones'} con sus respuestas. Esta acción no se puede deshacer.`}
      />

      <ConfirmDialog
        isOpen={deleteId !== null}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Eliminar Notificación"
        message="¿Está seguro de eliminar esta notificación?"
      />
    </div>
  );
}
