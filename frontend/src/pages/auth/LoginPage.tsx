import FuncionaConAulakipu from '../../components/ui/Aulakipu';
import KipuDeIngreso from '../../components/ui/KipuDeIngreso';
import { Guardando } from '../../components/ui/KipuCargando';
import { useTheme } from '../../context/ThemeContext';
import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { COLEGIO } from '../../colegio';
import { useAuth } from '../../context/AuthContext';
import { Sun, Moon } from 'lucide-react';
import toast from 'react-hot-toast';
import InstallAppCard from '../../components/ui/InstallAppCard';

export default function LoginPage() {
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast.error('Complete todos los campos');
      return;
    }

    setIsLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (error) {
      // El error ya se muestra en AuthContext
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app-surface ingreso">
      <aside className="ingreso-vino">
        <KipuDeIngreso className="ingreso-kipu" />
        <div className="hidden lg:block">
          <p className="ingreso-lema">Todo lo que pasa en tu colegio queda anotado.</p>
          <p className="mt-4 text-lg">
            Notas, asistencia y horarios para docentes, estudiantes, familias y administración.
          </p>
        </div>
      </aside>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
        className="ingreso-tema"
      >
        {theme === 'dark' ? (
          <Sun className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Moon className="h-5 w-5" aria-hidden="true" />
        )}
      </button>
      <main className="ingreso-forma">
        <div className="ingreso-colegio">
          <img src={COLEGIO.logo} alt="" width={72} height={72} />
          <span className="hidden max-w-[6em] lg:block">{COLEGIO.nombre}</span>
        </div>
        <div>
          <h1>
            <span className="lg:hidden">{COLEGIO.nombre}</span>
            <span className="hidden lg:inline">Ingresa a tu cuenta</span>
          </h1>
          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div>
              <label htmlFor="correo" className="mb-1.5 block font-semibold">
                Correo electrónico
              </label>
              <input
                id="correo"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
                placeholder="nombre.apellido@colegio.edu"
                autoComplete="email"
              />
            </div>
            <div>
              <label htmlFor="clave" className="mb-1.5 block font-semibold">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="clave"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="input-field pr-24"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="enlace absolute right-1 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>
            <button type="submit" disabled={isLoading} className="btn-primary mt-8! w-full">
              {isLoading ? <Guardando texto="Ingresando…" /> : 'Ingresar'}
            </button>
          </form>
          <div className="mt-3">
            <InstallAppCard compacto permitirOcultar={false} />
          </div>
          {COLEGIO.galeria && (
            <p className="mt-6 text-center text-gray-500">
              ¿Quieres conocer el colegio?{' '}
              <Link to="/galeria" className="font-bold text-(--app-enlace) underline-offset-4 hover:underline">
                Ver la galería de fotos
              </Link>
            </p>
          )}
        </div>
        <FuncionaConAulakipu className="justify-center" />
      </main>
    </div>
  );
}
