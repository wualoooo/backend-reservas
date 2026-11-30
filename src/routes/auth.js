import { Router } from 'express';
import { registro, login } from '../controllers/authController.js';
import { verifyToken } from '../middlewares/authMiddleware.js';

const router = Router();

router.post('/registro', registro);
router.post('/login', login);

// Ruta protegida de prueba para obtener "mi perfil"
router.get('/me', verifyToken, (req, res) => {
    res.status(200).json({ success: true, data: req.user });
});

export default router;