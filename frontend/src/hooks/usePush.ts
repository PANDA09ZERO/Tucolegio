import { useCallback, useEffect, useState } from 'react';
import { notificacionesApi } from '../api/endpoints';

// El service worker solo se registra en la versión publicada (main.tsx).
export const pushDisponible = () =>
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

const suscripcionActual = async () =>
  (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) || null;
const aBytes = (clave: string) =>
  Uint8Array.from(atob(clave.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Al entrar: el celular ya suscrito pasa a la cuenta que inició sesión. */
export async function sincronizarPush() {
  if (!pushDisponible()) return;
  const actual = await suscripcionActual().catch(() => null);
  if (actual) await notificacionesApi.suscribirPush(actual.toJSON()).catch(() => {});
}
/** Al cerrar sesión o apagarlos. El servidor borra el registro cuando el navegador lo rechaza. */
export async function apagarPush() {
  if (!pushDisponible()) return;
  await (await suscripcionActual().catch(() => null))?.unsubscribe().catch(() => {});
}

export type EstadoPush = 'cargando' | 'no-disponible' | 'bloqueado' | 'apagado' | 'activo';
export function usePush() {
  const [estado, setEstado] = useState<EstadoPush>('cargando');
  const [clave, setClave] = useState('');
  useEffect(() => {
    let vigente = true;
    (async () => {
      if (!pushDisponible()) return 'no-disponible';
      const publica = (await notificacionesApi.clavePush()).data.data?.clave;
      if (!publica) return 'no-disponible';
      if (vigente) setClave(publica);
      if (Notification.permission === 'denied') return 'bloqueado';
      return (await suscripcionActual()) ? 'activo' : 'apagado';
    })()
      .catch(() => 'no-disponible' as const)
      .then((e) => {
        if (vigente) setEstado(e as EstadoPush);
      });
    return () => {
      vigente = false;
    };
  }, []);
  const activar = useCallback(async () => {
    const permiso = await Notification.requestPermission();
    if (permiso !== 'granted') {
      setEstado(permiso === 'denied' ? 'bloqueado' : 'apagado');
      return false;
    }
    // Una suscripción hecha con otra clave impide crear la nueva.
    await apagarPush();
    const registro = await navigator.serviceWorker.ready;
    const nueva = await registro.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: aBytes(clave)
    });
    try {
      await notificacionesApi.suscribirPush(nueva.toJSON());
    } catch (error) {
      await nueva.unsubscribe().catch(() => {});
      throw error;
    }
    setEstado('activo');
    return true;
  }, [clave]);
  const desactivar = useCallback(async () => {
    await apagarPush();
    setEstado('apagado');
  }, []);
  return { estado, activar, desactivar };
}
