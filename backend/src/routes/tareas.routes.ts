// Tareas (/api/tareas): lo que deben traer o hacer los alumnos de un curso para una fecha.
import { Router } from 'express';
import { createTarea, deleteTarea, getMisTareas, getTareasOferta } from '../controllers/tareas.controller';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();
router.use(authenticate);
router.get('/mias', authorize('alumno', 'apoderado'), getMisTareas);
router.use(authorize('administrador', 'profesor'));
router.get('/oferta/:ofertaId', getTareasOferta);
router.post('/oferta/:ofertaId', createTarea);
router.delete('/oferta/:ofertaId/:id', deleteTarea);

export default router;
