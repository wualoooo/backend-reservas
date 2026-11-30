import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import healthRoutes from './routes/health.js';
import { errorHandler } from './middlewares/errorHandler.js';
import authRoutes from './routes/auth.js';
import propiedadesRoutes from './routes/propiedades.js';
import reservasRoutes from './routes/reservas.js';
import resenasRoutes from './routes/resenas.js';
import notificacionesRoutes from './routes/notificaciones.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// 1. Middlewares globales
app.use(helmet()); // Seguridad de cabeceras HTTP
app.use(cors()); // Permite peticiones desde tu frontend React
app.use(express.json()); // Parsea body JSON

// 2. Rutas
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/propiedades', propiedadesRoutes);
app.use('/api/reservas', reservasRoutes);
app.use('/api/propiedades/:id/resenas', resenasRoutes); 
app.use('/api/reservas', reservasRoutes);
app.use('/api/notificaciones', notificacionesRoutes);

// 3. Manejo de rutas no encontradas (404)
app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Ruta no encontrada' });
});

// 4. Manejador de errores centralizado
app.use(errorHandler);

app.listen(PORT, () => {
    console.log(`🚀 Servidor orquestador corriendo en http://localhost:${PORT}`);
    console.log(`🩺 Healthcheck: http://localhost:${PORT}/api/health`);
});