// Panel de inicio (/api/dashboard): cifras y gráficos para administrador y profesor.
import { Router } from 'express';
import {
  getDashboardStats,
  getRendimientoPorGrado,
  getAsistenciaReciente,
  getAsistenciaPorGrado,
  getActividadReciente
} from '../controllers/dashboard.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate, authorize('administrador', 'profesor'));

router.get('/stats', getDashboardStats);
router.get('/rendimiento', getRendimientoPorGrado);
router.get('/asistencia-reciente', getAsistenciaReciente);
router.get('/asistencia-por-grado', authorize('administrador'), getAsistenciaPorGrado);
router.get('/actividad-reciente', getActividadReciente);

export default router;
