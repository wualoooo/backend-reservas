import { Router } from 'express';
import { crearReserva, verificarDisponibilidad } from '../controllers/reservasController.js';
import { verifyToken, hasRole } from '../middlewares/authMiddleware.js';

const router = Router();

// GET público: Para que el calendario del frontend sepa qué días bloquear
router.get('/propiedad/:id/disponibilidad', verificarDisponibilidad);

// POST protegido: Solo los huéspedes pueden reservar
router.post('/', verifyToken, hasRole('huesped'), crearReserva);

export default router;