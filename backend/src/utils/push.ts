import { waitUntil } from '@vercel/functions';
import { sendNotification } from 'web-push';
import { RowDataPacket } from '../config/postgres';
import pool from '../config/database';
import { logError } from './logger';

export const clavePush = () => process.env.VAPID_PUBLIC_KEY || null;

// Seguridad: el servidor escribe a esta dirección, así que solo se aceptan los servicios de los navegadores.
const SERVICIOS = [
  'fcm.googleapis.com',
  '.push.services.mozilla.com',
  '.push.apple.com',
  '.notify.windows.com'
];
export function endpointPush(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1000) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      SERVICIOS.some((s) => (s.startsWith('.') ? url.hostname.endsWith(s) : url.hostname === s))
    );
  } catch {
    return false;
  }
}

const LOTE = 25;
/**
 * Avisa en los celulares de cada usuario. El texto es general a propósito: la pantalla bloqueada
 * la ve cualquiera y el detalle puede ser de un menor. Nunca interrumpe la operación que lo originó.
 */
export function enviarPush(avisos: Array<[number, string | null]>) {
  const envio = enviar(avisos);
  // Vercel congela la función al responder; esto la mantiene hasta terminar. En otro servidor no hace nada.
  waitUntil(envio);
  return envio;
}
async function enviar(avisos: Array<[number, string | null]>) {
  if (!clavePush() || !avisos.length) return;
  try {
    const links = new Map(avisos);
    const [equipos] = await pool.query<RowDataPacket[]>(
      `SELECT s.id, s.usuario_id, s.endpoint, s.p256dh, s.auth FROM push_suscripciones s
       JOIN usuarios u ON u.id = s.usuario_id WHERE u.activo = 1 AND s.usuario_id IN (?)`,
      [[...links.keys()]]
    );
    for (let i = 0; i < equipos.length; i += LOTE)
      await Promise.all(
        equipos.slice(i, i + LOTE).map(async (e) => {
          try {
            await sendNotification(
              { endpoint: e.endpoint, keys: { p256dh: e.p256dh, auth: e.auth } },
              JSON.stringify({ link: links.get(Number(e.usuario_id)) || '/' }),
              {
                TTL: 24 * 60 * 60,
                timeout: 10_000,
                vapidDetails: {
                  subject: process.env.VAPID_SUBJECT!,
                  publicKey: process.env.VAPID_PUBLIC_KEY!,
                  privateKey: process.env.VAPID_PRIVATE_KEY!
                }
              }
            );
          } catch (error: any) {
            // 404/410: la persona desactivó los avisos o quitó la app.
            if ([404, 410].includes(error?.statusCode))
              await pool.query('DELETE FROM push_suscripciones WHERE id = ?', [e.id]);
            else
              logError('No se pudo enviar un aviso al celular:', error?.statusCode || error?.code || 'sin respuesta');
          }
        })
      );
  } catch (error) {
    logError('No se pudieron enviar los avisos al celular:', error);
  }
}
