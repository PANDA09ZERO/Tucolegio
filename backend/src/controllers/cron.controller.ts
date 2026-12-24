import { timingSafeEqual } from 'crypto';
import { Request, Response } from 'express';
import pool from '../config/database';
import { evaluarAlertas } from '../utils/alertasReglas';
import { logError } from '../utils/logger';
import { suspension } from '../utils/operations';
import { sendError, sendSuccess } from '../utils/response';

/** Revisión diaria de alertas. Solo responde a quien envía CRON_SECRET, como hace Vercel. */
export async function cronAlertas(req: Request, res: Response) {
  const secreto = process.env.CRON_SECRET;
  const recibido = Buffer.from(req.headers.authorization || '');
  const esperado = Buffer.from(`Bearer ${secreto}`);
  if (!secreto || recibido.length !== esperado.length || !timingSafeEqual(recibido, esperado))
    return sendError(res, 'No autorizado', 401);
  try {
    if ((await suspension()).suspended) return sendSuccess(res, null, 'Sistema suspendido');
    return sendSuccess(res, await evaluarAlertas(pool));
  } catch (error) {
    logError('Error al revisar las alertas:', error);
    return sendError(res, 'No se pudieron revisar las alertas');
  }
}
