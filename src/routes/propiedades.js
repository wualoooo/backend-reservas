import { Router } from 'express';
import { crearPropiedad, obtenerPropiedades, obtenerPropiedadPorId, obtenerMisPropiedades } from '../controllers/propiedadesController.js';
import { verifyToken, hasRole } from '../middlewares/authMiddleware.js';

const router = Router();

// GET público para ver el catálogo
router.get('/', obtenerPropiedades);

// POST protegido: Valida que el token exista y que el usuario tenga rol 'anfitrion' o 'administrador'
router.post('/', verifyToken, hasRole('anfitrion', 'administrador'), crearPropiedad);
router.get('/mis-propiedades', verifyToken, hasRole('anfitrion', 'administrador'), obtenerMisPropiedades);
router.get('/:id', obtenerPropiedadPorId);

export default router;