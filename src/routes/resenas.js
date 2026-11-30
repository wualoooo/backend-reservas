import { Router } from 'express';
import { crearResena, obtenerResenas } from '../controllers/resenasController.js';
import { verifyToken, hasRole } from '../middlewares/authMiddleware.js';

const router = Router({ mergeParams: true }); // mergeParams permite leer el :id desde la ruta padre

// GET público: Cualquiera puede ver las reseñas
router.get('/', obtenerResenas);

// POST protegido: Solo huéspedes pueden reseñar
router.post('/', verifyToken, hasRole('huesped'), crearResena);

export default router;