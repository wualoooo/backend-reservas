import { db } from '../config/firebase.js';

export const obtenerMisNotificaciones = async (req, res, next) => {
    try {
        const usuario_id = req.user.usuario_id;

        const snapshot = await db.collection('notificaciones_actividad')
            .where('destinatario_id', '==', usuario_id)
            .orderBy('creado_en', 'desc')
            .limit(20)
            .get();

        const notificaciones = [];
        snapshot.forEach(doc => notificaciones.push({ id: doc.id, ...doc.data() }));

        res.status(200).json({ success: true, data: notificaciones });
    } catch (error) {
        next(error);
    }
};