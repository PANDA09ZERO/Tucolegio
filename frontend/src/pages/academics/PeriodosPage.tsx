import { EsqueletoTarjetas } from '../../components/ui/Esqueletos';
import { useActualizar } from '../../hooks/useMovimiento';
import { ErrorCarga, Guardando } from '../../components/ui/KipuCargando';
import PageHeading from '../../components/ui/PageHeading';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import React, { useEffect, useState } from 'react';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import { periodosApi } from '../../api/endpoints';
import type { PeriodoAcademico } from '../../types';
import toast from 'react-hot-toast';

export default function PeriodosPage() {
  const { user } = useAuth();
  const isAdmin = user?.rol === 'administrador';
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  const [periodos, setPeriodos] = useState<PeriodoAcademico[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<PeriodoAcademico | null>(null);
  const [formData, setFormData] = useState({ nombre: '', fecha_inicio: '', fecha_fin: '', activo: false });

  const validActivation = Boolean(
    formData.fecha_inicio &&
    formData.fecha_fin &&
    formData.fecha_inicio <= today &&
    today <= formData.fecha_fin
  );

  useEffect(() => {
    loadPeriodos();
  }, []);

  const loadPeriodos = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await periodosApi.getAll();
      setPeriodos(res.data.data || []);
    } catch (error: any) {
      setError(error.response?.data?.message || 'No se pudieron cargar los periodos');
    } finally {
      setLoading(false);
    }
  };

  useActualizar(() => void loadPeriodos());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!formData.nombre.trim() || formData.fecha_inicio > formData.fecha_fin) {
      toast.error('Revisa el nombre y el orden de las fechas');
      return;
    }
    if (formData.activo && !validActivation) {
      toast.error('Solo puedes activar un periodo dentro de sus fechas (hora de Lima)');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await periodosApi.update(editing.id, { ...formData, activo: formData.activo ? 1 : 0 });
        toast.success('Periodo actualizado');
      } else {
        await periodosApi.create({ ...formData, activo: formData.activo ? 1 : 0 });
        toast.success('Periodo creado');
      }
      setShowModal(false);
      setEditing(null);
      loadPeriodos();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('¿Eliminar este periodo?')) return;
    try {
      await periodosApi.delete(id);
      toast.success('Eliminado');
      loadPeriodos();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeading
        title="Periodos académicos"
        description="Solo uno puede estar vigente. Consulta el detalle de cada periodo."
        principal={
          isAdmin && (
            <button
              type="button"
              onClick={() => {
                setFormData({ nombre: '', fecha_inicio: '', fecha_fin: '', activo: false });
                setEditing(null);
                setShowModal(true);
              }}
              className="btn-primary"
            >
              Nuevo Periodo
            </button>
          )
        }
      />
      {error && (
        <ErrorCarga detalle={error} onReintentar={loadPeriodos} />
      )}
      {!loading && !error && !periodos.length && (
        <div className="card text-gray-500">No hay periodos disponibles.</div>
      )}
      {loading && !periodos.length && <EsqueletoTarjetas cantidad={3} texto="Cargando periodos" />}
      <div className="filas">
        {periodos.map((p) => (
          <div key={p.id} className="fila">
            <div className="flex flex-1 items-center justify-between gap-4 sm:justify-start sm:gap-8">
              <div>
                <h2 className="text-lg! font-semibold">{p.nombre}</h2>
                <p className="text-gray-500">
                  {p.fecha_inicio.slice(0, 10).split('-').reverse().join('/')} -{' '}
                  {p.fecha_fin.slice(0, 10).split('-').reverse().join('/')}
                </p>
              </div>
              <Badge variant={p.activo ? 'success' : 'default'}>
                {p.activo
                  ? 'Vigente'
                  : new Date(`${p.fecha_fin.slice(0, 10)}T23:59:59`) < new Date()
                    ? 'Histórico'
                    : 'Inactivo'}
              </Badge>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <Link
                to={`/periodos/${p.id}`}
                className="enlace"
                aria-label={`Ver detalle de ${p.nombre}`}
              >
                Ver detalle
              </Link>
              {isAdmin && (
                <>
                  <button
                    onClick={() => {
                      setEditing(p);
                      setFormData({
                        nombre: p.nombre,
                        fecha_inicio: p.fecha_inicio.slice(0, 10),
                        fecha_fin: p.fecha_fin.slice(0, 10),
                        activo: !!p.activo
                      });
                      setShowModal(true);
                    }}
                    className="enlace"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="enlace enlace-rojo"
                  >
                    Eliminar
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal
        isOpen={isAdmin && showModal}
        onClose={() => {
          if (!saving) setShowModal(false);
        }}
        title={editing ? 'Editar Periodo' : 'Nuevo Periodo'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="period-name" className="mb-1 block font-semibold">
              Nombre *
            </label>
            <input
              id="period-name"
              type="text"
              maxLength={100}
              value={formData.nombre}
              onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
              className="input-field"
              placeholder="Ej: 2024-I"
              required
            />
          </div>
          {!loading && !error && !periodos.length && (
            <div className="card text-gray-500">No hay periodos disponibles.</div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="period-start" className="mb-1 block font-semibold">
                Inicio *
              </label>
              <input
                id="period-start"
                type="date"
                value={formData.fecha_inicio}
                onChange={(e) => setFormData({ ...formData, fecha_inicio: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div>
              <label htmlFor="period-end" className="mb-1 block font-semibold">
                Fin *
              </label>
              <input
                id="period-end"
                type="date"
                value={formData.fecha_fin}
                onChange={(e) => setFormData({ ...formData, fecha_fin: e.target.value })}
                className="input-field"
                required
              />
            </div>
          </div>
          <label className="flex items-center gap-2">
            <input
              disabled={saving || (!validActivation && !formData.activo)}
              type="checkbox"
              checked={formData.activo}
              onChange={(e) => setFormData({ ...formData, activo: e.target.checked })}
              className="rounded"
            />
            <span className="text-sm text-gray-700">Periodo activo (desactiva otros)</span>
          </label>
          {!validActivation && (
            <p className="text-sm text-amber-700">
              Hoy ({today.split('-').reverse().join('/')}) no está dentro del rango indicado. Puedes guardar
              el periodo inactivo.
            </p>
          )}
          <div className="flex flex-col-reverse justify-end gap-2 border-t pt-4 sm:flex-row sm:gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => setShowModal(false)}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? <Guardando /> : editing ? 'Actualizar' : 'Crear'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
