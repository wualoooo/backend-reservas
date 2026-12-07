import { Router } from 'express';
import { crearReserva, verificarDisponibilidad, actualizarReserva, eliminarReserva, obtenerMisReservas } from '../controllers/reservasController.js';
import { verifyToken, hasRole } from '../middlewares/authMiddleware.js';
const router = Router();

// GET público: Para que el calendario del frontend sepa qué días bloquear
router.get('/propiedad/:id/disponibilidad', verificarDisponibilidad);

router.get('/mis-viajes', verifyToken, hasRole('huesped'), obtenerMisReservas);
// POST protegido: Solo los huéspedes pueden reservar
router.post('/', verifyToken, hasRole('huesped'), crearReserva);
router.put('/:id', verifyToken, hasRole('huesped'), actualizarReserva);
router.delete('/:id', verifyToken, hasRole('huesped'), eliminarReserva);

export default router;