import { Router } from 'express';
import { obtenerMisNotificaciones } from '../controllers/notificacionesController.js';
import { verifyToken } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/', verifyToken, obtenerMisNotificaciones);

export default router;