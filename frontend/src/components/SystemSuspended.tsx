import { Lienzo, Soga } from './ui/kipu';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
export default function SystemSuspended() {
  const [suspended, setSuspended] = useState(false);
  const { logout, user } = useAuth();
  useEffect(() => {
    const show = () => setSuspended(true);
    window.addEventListener('system:suspended', show);
    return () => window.removeEventListener('system:suspended', show);
  }, []);
  if (!suspended || user?.rolSistema === 'superadministrador') return null;
  return (
    <div
      className="app-surface fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#6d1029] p-6 text-[#fff4ef]"
      role="alert"
    >
      <section className="w-full max-w-lg space-y-5">
        <Lienzo ancho={420} alto={40}>
          <Soga d="M8 20H412" g={14} hilo="crema" />
        </Lienzo>
        <h1 className="font-display text-3xl font-semibold">Servicio suspendido temporalmente</h1>
        <p className="text-lg">Tus datos se conservan. Intenta ingresar más tarde.</p>
        <div className="flex flex-wrap gap-3">
          <button className="btn-primary" onClick={() => window.location.reload()}>
            Volver a intentar
          </button>
          <button
            className="btn-secondary"
            onClick={() => {
              setSuspended(false);
              logout();
            }}
          >
            Cerrar sesión
          </button>
        </div>
      </section>
    </div>
  );
}
