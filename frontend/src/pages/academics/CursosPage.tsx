import { useDebounce } from '../../hooks/useDebounce';
import SearchInput from '../../components/ui/SearchInput';
import Badge from '../../components/ui/Badge';
import DataTable from '../../components/ui/DataTable';
import PageHeading from '../../components/ui/PageHeading';
import { MarcaPestana } from '../../components/ui/KipuCargando';
import { EsqueletoRegistros } from '../../components/ui/Esqueletos';
import { usePrimeraCarga, useActualizar } from '../../hooks/useMovimiento';
import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { configuracionApi, cursosApi, gradosApi } from '../../api/endpoints';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import type { Curso, OfertaAcademica } from '../../types';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { usePeriodo } from '../../context/PeriodoContext';

export default function CursosPage() {
  const { user } = useAuth();
  const canManageCourses = user?.rol === 'administrador';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [cursos, setCursos] = useState<Curso[]>([]);
  const [ofertas, setOfertas] = useState<OfertaAcademica[]>([]);
  // Contexto global de periodo académico (vigente por defecto)
  const { periodoId } = usePeriodo();
  const [vista, setVista] = useState<'ofertas' | 'catalogo'>('ofertas');
  const [loading, setLoading] = useState(true);
  const [loadingOfertas, setLoadingOfertas] = useState(true);
  const [grados, setGrados] = useState<any[]>([]);
  const search = searchParams.get('search') || '';
  const gradoId = searchParams.get('grado_id') || '';
  const nivel = searchParams.get('nivel') || '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [busqueda, setBusqueda] = useState(search);
  const buscado = useDebounce(busqueda.trim());
  useEffect(() => {
    setSearchParams(
      (actual) => {
        if ((actual.get('search') || '') === buscado) return actual;
        const params = new URLSearchParams(actual);
        if (buscado) params.set('search', buscado);
        else params.delete('search');
        params.set('page', '1');
        return params;
      },
      { replace: true }
    );
  }, [buscado]);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Curso | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    nombre: '',
    codigo: '',
    descripcion: '',
    nivel: '',
    grado_id: ''
  });

  const primeraOferta = usePrimeraCarga(loadingOfertas, ofertas.length > 0, periodoId);
  const [recarga, setRecarga] = useState(0);
  useActualizar(() => {
    void loadData();
    setRecarga((n) => n + 1);
  });
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 20 };
      if (search) params.search = search;
      if (gradoId) params.grado_id = gradoId;
      if (nivel) params.nivel = nivel;
      const res = await cursosApi.getAll(params);
      setCursos(res.data?.data || []);
      setTotalPages(Math.max(1, res.data?.totalPages || 1));
      setTotal(res.data?.total || 0);
    } catch (error) {
      console.error('Error loading courses:', error);
      setCursos([]);
      setTotalPages(1);
    } finally {
      setLoading(false);
    }
  }, [page, search, gradoId, nivel]);

  const loadGrados = async () => {
    try {
      const res = await gradosApi.getAll();
      setGrados(res.data.data || []);
    } catch (error) {
      console.error('Error loading grados:', error);
    }
  };

  useEffect(() => {
    loadData();
    loadGrados();
  }, [loadData]);

  useEffect(() => {
    if (!periodoId) return;
    setLoadingOfertas(true);
    configuracionApi
      .getOfertas({
        periodo_id: Number(periodoId),
        grado_id: gradoId ? Number(gradoId) : undefined,
        nivel: nivel || undefined,
        search: search || undefined
      })
      .then((response) => setOfertas(response.data.data || []))
      .catch(() => {
        setOfertas([]);
        toast.error('No se pudieron cargar las ofertas académicas');
      })
      .finally(() => setLoadingOfertas(false));
  }, [periodoId, gradoId, nivel, search, recarga]);

  const handleGradoChange = (newGradoId: string) => {
    const params: any = { page: '1' };
    if (search) params.search = search;
    if (nivel) params.nivel = nivel;
    if (newGradoId) params.grado_id = newGradoId;
    setSearchParams(params);
  };

  const handleNivelChange = (newNivel: string) => {
    const params: any = { page: '1' };
    if (search) params.search = search;
    if (newNivel) params.nivel = newNivel;
    setSearchParams(params);
  };

  const goToPage = (newPage: number) => {
    const params = new URLSearchParams(searchParams);
    params.set('page', String(newPage));
    setSearchParams(params);
  };

  const gradosFiltrados = nivel ? grados.filter((g) => g.nivel === nivel) : grados;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const dataToSend = {
        nombre: formData.nombre,
        codigo: formData.codigo,
        descripcion: formData.descripcion,
        grado_id: formData.grado_id ? parseInt(formData.grado_id) : null
      };
      if (editing) {
        await cursosApi.update(editing.id, dataToSend);
        toast.success('Curso actualizado');
      } else {
        await cursosApi.create(dataToSend);
        toast.success('Curso creado');
      }
      setShowModal(false);
      setEditing(null);
      resetForm();
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al guardar');
    }
  };

  const resetForm = () => {
    setFormData({ nombre: '', codigo: '', descripcion: '', nivel: '', grado_id: '' });
  };

  const openEdit = (curso: Curso) => {
    setEditing(curso);
    setFormData({
      nombre: curso.nombre,
      codigo: curso.codigo || '',
      descripcion: curso.descripcion || '',
      nivel: (curso as any).nivel || '',
      grado_id: curso.grado_id?.toString() || ''
    });
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await cursosApi.delete(deleteId);
      toast.success('Curso eliminado');
      setDeleteId(null);
      loadData();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Error al eliminar');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeading
        title="Cursos"
        description="El catálogo define los cursos. Las ofertas y sus docentes se configuran una sola vez en Estructura académica."
        principal={
          canManageCourses &&
          vista === 'catalogo' && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setEditing(null);
                setShowModal(true);
              }}
              className="btn-primary"
            >
              Nuevo Curso
            </button>
          )
        }
      >
        {canManageCourses && (
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              navigate(
                `/admin/configuracion-academica?periodo_id=${periodoId}${gradoId ? `&grado_id=${gradoId}` : ''}`
              )
            }
          >
            Gestionar estructura
          </button>
        )}
      </PageHeading>
      <div className="mov-pestanas">
        <MarcaPestana />
        <button
          onClick={() => setVista('ofertas')}
          aria-pressed={vista === 'ofertas'}
        >
          Ofertas académicas
        </button>
        <button
          onClick={() => setVista('catalogo')}
          aria-pressed={vista === 'catalogo'}
        >
          Catálogo de cursos
        </button>
      </div>
      <div className="filtros">
        <SearchInput
          value={busqueda}
          onChange={setBusqueda}
          placeholder="Buscar curso..."
        />
            <select
              aria-label="Nivel"
              className="input-field"
              onChange={(e) => handleNivelChange(e.target.value)}
              value={nivel}
            >
              <option value="">Todos los niveles</option>
              <option value="Inicial">Inicial</option>
              <option value="Primaria">Primaria</option>
              <option value="Secundaria">Secundaria</option>
            </select>
            <select
              aria-label="Grado"
              className="input-field"
              onChange={(e) => handleGradoChange(e.target.value)}
              value={gradoId}
            >
              <option value="">Todos los grados</option>
              {gradosFiltrados.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nombre}
                </option>
              ))}
            </select>
      </div>
      {vista === 'ofertas' &&
        (primeraOferta ? (
          <EsqueletoRegistros resumen={2} texto="Cargando ofertas" />
        ) : ofertas.length === 0 ? (
          <div className="card py-10 text-center text-gray-500">
            No hay ofertas configuradas para este periodo y filtros.
          </div>
        ) : (
          <DataTable
            data={ofertas.map((o) => ({ ...o, id: o.periodo_grado_curso_id }))}
            sinAbrir
            onRowClick={(o) => navigate(`/cursos/oferta/${o.periodo_grado_curso_id}`)}
            columns={[
              { key: 'curso', label: 'Curso' },
              { key: 'codigo', label: 'Código', render: (o) => o.codigo || `CUR-${o.curso_id}` },
              { key: 'grado', label: 'Grado', summary: true, render: (o) => `${o.grado}, ${o.nivel}` },
              { key: 'alumnos_count', label: 'Alumnos', summary: true, render: (o) => o.alumnos_count || 0 },
              { key: 'periodo', label: 'Periodo' },
              {
                key: 'acciones',
                label: '',
                render: (o) => (
                  <button
                    type="button"
                    className="enlace"
                    aria-label={`Ver oferta de ${o.curso}, ${o.grado}`}
                    onClick={() => navigate(`/cursos/oferta/${o.periodo_grado_curso_id}`)}
                  >
                    Ver curso
                  </button>
                )
              }
            ]}
          />
        ))}
      {vista === 'catalogo' && (
        <DataTable
          data={cursos}
          page={page}
          totalPages={totalPages}
          total={total}
          onPageChange={goToPage}
          emptyMessage="No hay cursos con estos filtros"
          sinAbrir
          onRowClick={(c) => navigate(`/cursos/${c.id}`)}
          columns={[
            { key: 'nombre', label: 'Curso' },
            { key: 'codigo', label: 'Código', render: (c) => c.codigo || `CUR-${c.id}` },
            {
              key: 'grado',
              label: 'Grado',
              summary: true,
              render: (c) => c.grado_nombre || c.grado_id || 'Sin grado'
            },
            {
              key: 'profesor',
              label: 'Profesor',
              render: (c) => {
                const p = (c as any).profesores?.[0];
                return p ? `${p.nombre} ${p.apellido}` : c.descripcion || 'Sin profesor asignado';
              }
            },
            {
              key: 'estado',
              label: 'Estado',
              render: (c) => (
                <Badge variant={(c.estado || 'Abierto') === 'Abierto' ? 'success' : 'default'}>
                  {c.estado || 'Abierto'}
                </Badge>
              )
            },
            {
              key: 'acciones',
              label: '',
              render: (c) => (
                <>
                  <button
                    type="button"
                    className="enlace"
                    aria-label={`Ver detalle de ${c.nombre}`}
                    onClick={() => navigate(`/cursos/${c.id}`)}
                  >
                    Ver detalle
                  </button>
                  {canManageCourses && (
                    <>
                      <button
                        type="button"
                        className="enlace"
                        aria-label={`Editar ${c.nombre}`}
                        onClick={() => openEdit(c)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="enlace enlace-rojo"
                        aria-label={`Eliminar ${c.nombre}`}
                        onClick={() => setDeleteId(c.id)}
                      >
                        Eliminar
                      </button>
                    </>
                  )}
                </>
              )
            }
          ]}
        />
      )}

      {canManageCourses && (
        <Modal
          isOpen={showModal}
          onClose={() => {
            setShowModal(false);
            setEditing(null);
          }}
          title={editing ? 'Editar Curso' : 'Nuevo Curso'}
          size="md"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block font-semibold">Nombre *</label>
              <input
                type="text"
                value={formData.nombre}
                onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Código</label>
              <input
                type="text"
                value={formData.codigo}
                onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                className="input-field"
                placeholder="Ej: MAT-4"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Descripción</label>
              <textarea
                value={formData.descripcion}
                onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                className="input-field"
                rows={3}
                placeholder="Descripción del curso..."
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Nivel</label>
              <select
                value={formData.nivel}
                onChange={(e) => setFormData({ ...formData, nivel: e.target.value, grado_id: '' })}
                className="input-field"
              >
                <option value="">Sin nivel</option>
                <option value="Inicial">Inicial</option>
                <option value="Primaria">Primaria</option>
                <option value="Secundaria">Secundaria</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">Grado</label>
              <select
                value={formData.grado_id}
                onChange={(e) => setFormData({ ...formData, grado_id: e.target.value })}
                className="input-field"
                disabled={!formData.nivel}
              >
                <option value="">Sin grado</option>
                {formData.nivel
                  ? grados
                      .filter((g) => g.nivel === formData.nivel)
                      .map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.nombre}
                        </option>
                      ))
                  : grados.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nombre}
                      </option>
                    ))}
              </select>
              {!formData.nivel && <small className="text-gray-500">Seleccione un nivel primero</small>}
            </div>
            <div className="form-actions">
              <button
                type="button"
                onClick={() => {
                  setShowModal(false);
                  setEditing(null);
                }}
                className="btn-secondary"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-primary">
                {editing ? 'Actualizar' : 'Crear'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {canManageCourses && (
        <ConfirmDialog
          isOpen={deleteId !== null}
          onClose={() => setDeleteId(null)}
          onConfirm={handleDelete}
          title="Eliminar Curso"
          message="¿Estás seguro de que deseas eliminar este curso? Esta acción no se puede deshacer."
        />
      )}
    </div>
  );
}
