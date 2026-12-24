import axios from 'axios';

// La app llama siempre a /api en su propio dominio: en desarrollo lo atiende el proxy de Vite y en Vercel,
// la función api/index.js (ver vercel.json en la raíz).
const client = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
    // El plan gratuito de ngrok muestra una página de aviso a los navegadores que rompería las
    // respuestas JSON; Vercel reenvía esta cabecera y ngrok la omite. Otros backends la ignoran.
    'ngrok-skip-browser-warning': 'true'
  }
});

let enCurso = 0;
/** Peticiones sin respuesta todavía: jalar para actualizar espera a que lleguen a cero. */
export const peticionesEnCurso = () => enCurso;

// Antes de cada petición se agrega el token guardado en el navegador.
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  enCurso++;
  return config;
});

// Si el servidor responde 401 (sesión vencida o inválida) se borra la sesión y se vuelve al login.
client.interceptors.response.use(
  (response) => {
    enCurso--;
    if (
      response.config.url === '/auth/change-password' &&
      response.config.headers?.Authorization === `Bearer ${localStorage.getItem('token')}`
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:invalid'));
    }
    return response;
  },
  (error) => {
    enCurso--;
    if (error.response?.data?.code === 'SYSTEM_SUSPENDED' && error.config?.url !== '/auth/login')
      window.dispatchEvent(new Event('system:suspended'));
    if (
      error.response?.status === 401 &&
      error.config?.url !== '/auth/login' &&
      error.config?.headers?.Authorization === `Bearer ${localStorage.getItem('token')}`
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:invalid'));
    }
    return Promise.reject(error);
  }
);

export default client;
