// Recibos de pago (/api/recibos). Cada rol abre solo los suyos; anular es de administración.
import { Router } from 'express';
import { anularRecibo, getMisPagos, getRecibo, getRecibosAnulados } from '../controllers/recibos.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);
router.get('/anulados', authorize('administrador'), getRecibosAnulados);
router.get('/mis-pagos', authorize('profesor'), getMisPagos);
router.get('/:id', authorize('administrador', 'profesor', 'alumno', 'apoderado'), getRecibo);
router.post('/:id/anular', authorize('administrador'), anularRecibo);

export default router;
