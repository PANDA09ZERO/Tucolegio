import PageHeading from '../../components/ui/PageHeading';
import { EsqueletoPagina } from '../../components/ui/Esqueletos';
import { ErrorCarga, Guardando, MarcaPestana } from '../../components/ui/KipuCargando';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi, estudianteApi, profesorPersonalApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import ChangePasswordForm from './ChangePasswordForm';

function date(value: unknown) {
  if (!value) return '';
  const text = String(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10).split('-').reverse().join('/') : text;
}
function Info({ title, fields }: { title: string; fields: Array<[string, unknown]> }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      <dl className="mt-3 grid min-w-0 gap-x-8 sm:grid-cols-2">
        {fields.map(([label, value]) => (
          <div key={label} className="fila min-w-0 justify-between py-3!">
            <dt className="text-gray-500">{label}</dt>
            <dd className="min-w-0 text-right font-semibold [overflow-wrap:anywhere]">
              {value == null || value === '' ? 'Sin registrar' : String(value)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
export default function ProfilePage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState('datos');
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [reload, setReload] = useState(0);
  const [savingPersonal, setSavingPersonal] = useState(false),
    [personalError, setPersonalError] = useState(''),
    [personalSaved, setPersonalSaved] = useState('');
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setProfile(null);
    const request =
      user?.rol === 'profesor'
        ? profesorPersonalApi.getPerfil()
        : user?.rol === 'alumno'
          ? estudianteApi.getContexto()
          : authApi.getProfile();
    request
      .then((response) => {
        if (!active) return;
        const data = user?.rol === 'alumno' ? response.data.data?.alumno : response.data.data;
        if (
          !data ||
          typeof data.nombre !== 'string' ||
          typeof data.apellido !== 'string' ||
          typeof data.email !== 'string'
        )
          throw new Error('El servidor no devolvió un perfil válido.');
        setProfile(data);
      })
      .catch((failure) => {
        if (active)
          setError(failure.response?.data?.message || failure.message || 'No se pudo cargar tu perfil.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload, user?.id, user?.rol]);
  if (loading)
    return (
      <EsqueletoPagina texto="Cargando perfil" />
    );
  if (error)
    return (
      <ErrorCarga detalle={error} onReintentar={() => setReload((n) => n + 1)} boton="Reintentar perfil" />
    );
  if (!profile) return null;
  const role =
    user?.rolSistema === 'superadministrador'
      ? 'Superadministrador'
      : {
          administrador: 'Administrador',
          profesor: 'Profesor',
          alumno: 'Estudiante',
          apoderado: 'Apoderado'
        }[user?.rol || ''] || '';
  const personal: Array<[string, unknown]> = [
    ['DNI', profile.dni],
    ['Teléfono', profile.telefono],
    ['Dirección', profile.direccion]
  ];
  if (user?.rolSistema === 'superadministrador') {
    personal.push(
      ['Fecha de nacimiento', date(profile.fecha_nacimiento)],
      [
        'Género',
        ({ M: 'Masculino', F: 'Femenino', Otro: 'Otro' } as Record<string, string>)[profile.genero] ||
          profile.genero
      ]
    );
  }
  async function savePersonalData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingPersonal) return;
    setSavingPersonal(true);
    setPersonalError('');
    setPersonalSaved('');
    try {
      await authApi.updatePersonalProfile({
        fecha_nacimiento: profile.fecha_nacimiento || null,
        genero: profile.genero
      });
      setPersonalSaved('Tus datos personales se actualizaron.');
    } catch (failure: any) {
      setPersonalError(failure.response?.data?.message || 'No se pudieron guardar tus datos personales.');
    } finally {
      setSavingPersonal(false);
    }
  }
  const institutional: Array<[string, unknown]> =
    user?.rol === 'profesor'
      ? [
          ['Especialidad', profile.especialidad],
          ['Título profesional', profile.titulo_profesional],
          ['Fecha de ingreso', date(profile.fecha_ingreso)]
        ]
      : user?.rol === 'alumno'
        ? [['Código de alumno', profile.codigo_alumno]]
        : [];
  return (
    <div className="profile-page space-y-5">
      <PageHeading title="Mi perfil" description="Tus datos y la seguridad de tu cuenta.">
        <button type="button" onClick={() => setReload((n) => n + 1)} className="btn-secondary">
          Actualizar perfil
        </button>
      </PageHeading>
      <section aria-label="Resumen de mi cuenta" className="flex min-w-0 items-center gap-4">
        <span
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#6d1029] font-display text-xl font-semibold text-[#fff4ef]"
        >
          {profile.nombre?.[0]}
          {profile.apellido?.[0]}
        </span>
        <div className="min-w-0">
          <h2 className="break-words">
            {profile.nombre} {profile.apellido}
          </h2>
          <p>{role}</p>
          <p className="break-all text-gray-500">{profile.email}</p>
        </div>
      </section>
      <nav aria-label="Secciones del perfil" className="lg:hidden">
        <div className="mov-pestanas mov-pestanas-fila">
        <MarcaPestana />
        {[
          ['datos', 'Mis datos'],
          ['seguridad', 'Seguridad']
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={section === key}
            aria-controls={`profile-${key}`}
            onClick={() => setSection(key)}
          >
            {label}
          </button>
        ))}
      </div>
          </nav>
      <div className="grid items-start gap-x-10 gap-y-5 lg:grid-cols-3">
        <div
          id="profile-datos"
          className={`min-w-0 space-y-5 lg:col-span-2 ${section === 'datos' ? '' : 'hidden lg:block'}`}
        >
          <Info title="Datos personales" fields={personal} />
          {institutional.length > 0 && <Info title="Información institucional" fields={institutional} />}
          {user?.rolSistema !== 'superadministrador' ? (
            <section className="card">
              <h2>Completa tus datos personales</h2>
              <p className="mt-1 text-gray-500">
                Puedes actualizar tu fecha de nacimiento y género. La dirección y los demás datos de identidad
                los gestiona administración.
              </p>
              <form className="mt-4 space-y-4" onSubmit={savePersonalData}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block font-semibold">
                    Fecha de nacimiento
                    <input
                      aria-label="Fecha de nacimiento"
                      className="input-field mt-1"
                      type="date"
                      value={String(profile.fecha_nacimiento || '').slice(0, 10)}
                      onChange={(event) =>
                        setProfile((current: any) => ({ ...current, fecha_nacimiento: event.target.value }))
                      }
                    />
                  </label>
                  <label className="block font-semibold">
                    Género
                    <select
                      aria-label="Género"
                      className="input-field mt-1"
                      value={profile.genero || 'Otro'}
                      onChange={(event) =>
                        setProfile((current: any) => ({ ...current, genero: event.target.value }))
                      }
                    >
                      <option value="M">Masculino</option>
                      <option value="F">Femenino</option>
                      <option value="Otro">Otro</option>
                    </select>
                  </label>
                </div>
                {personalError && (
                  <p role="alert" className="aviso aviso-rojo">
                    {personalError}
                  </p>
                )}
                {personalSaved && (
                  <p role="status" className="aviso">
                    {personalSaved}
                  </p>
                )}
                <button type="submit" className="btn-primary" disabled={savingPersonal}>
                  {savingPersonal ? <Guardando /> : 'Guardar datos'}
                </button>
              </form>
            </section>
          ) : (
            <p className="aviso-suave">Los datos personales de esta cuenta son de consulta.</p>
          )}
        </div>
        <div
          id="profile-seguridad"
          className={`min-w-0 space-y-4 ${section === 'seguridad' ? '' : 'hidden lg:block'}`}
        >
          <ChangePasswordForm minimum={user?.rolSistema === 'superadministrador' ? 12 : 6} />
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            className="btn-secondary w-full"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );
}
