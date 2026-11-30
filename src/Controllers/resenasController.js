import { supabase } from '../config/supabase.js';
import { db } from '../config/firebase.js';
import admin from 'firebase-admin'; // Para Timestamp nativo

export const crearResena = async (req, res, next) => {
    try {
        const propiedad_id = req.params.id;
        const huesped_id = req.user.usuario_id;
        const { calificacion_general, comentario, desglose_calificacion } = req.body;

        // 1. Validación Relacional: ¿El huésped realmente reservó aquí?
        const { data: reservas, error: reservaError } = await supabase
            .from('reservas')
            .select('reserva_id')
            .eq('propiedad_id', propiedad_id)
            .eq('huesped_id', huesped_id)
            .in('estado', ['confirmada', 'completada'])
            .limit(1);

        if (reservaError || reservas.length === 0) {
            throw { statusCode: 403, message: 'Solo huéspedes con reservas confirmadas pueden dejar reseñas.' };
        }

        const reserva_id = reservas[0].reserva_id;

        // 2. Transacción NoSQL: Guardar reseña y actualizar promedio de la propiedad
        const propiedadRef = db.collection('detalles_propiedades').doc(propiedad_id);
        const nuevaResenaRef = db.collection('resenas_propiedades').doc(); // Auto-ID

        await db.runTransaction(async (transaction) => {
            const propiedadDoc = await transaction.get(propiedadRef);
            if (!propiedadDoc.exists) throw { statusCode: 404, message: 'Detalles de propiedad no encontrados' };

            const data = propiedadDoc.data();
            const metricas = data.metricas_cacheadas || { calificacion_promedio: 0, total_resenas: 0 };
            
            // Recálculo del promedio
            const nuevoTotal = metricas.total_resenas + 1;
            const nuevoPromedio = ((metricas.calificacion_promedio * metricas.total_resenas) + calificacion_general) / nuevoTotal;

            // Operación A: Actualizar propiedad
            transaction.update(propiedadRef, {
                'metricas_cacheadas.calificacion_promedio': parseFloat(nuevoPromedio.toFixed(1)),
                'metricas_cacheadas.total_resenas': nuevoTotal
            });

            // Operación B: Insertar la reseña
            transaction.set(nuevaResenaRef, {
                propiedad_id,
                reserva_id,
                autor: {
                    usuario_id: huesped_id,
                    nombre_mostrar: req.user.rol_nombre === 'huesped' ? 'Huésped Verificado' : 'Usuario'
                },
                calificacion_general,
                desglose_calificacion: desglose_calificacion || {},
                comentario,
                creado_en: admin.firestore.FieldValue.serverTimestamp()
            });
        });

        res.status(201).json({
            success: true,
            message: 'Reseña publicada exitosamente. Promedio actualizado.'
        });
    } catch (error) {
        next(error);
    }
};

export const obtenerResenas = async (req, res, next) => {
    try {
        const propiedad_id = req.params.id;
        
        // Obtenemos las reseñas ordenadas por fecha (las más recientes primero)
        const snapshot = await db.collection('resenas_propiedades')
            .where('propiedad_id', '==', propiedad_id)
            .orderBy('creado_en', 'desc')
            .get();

        const resenas = [];
        snapshot.forEach(doc => {
            resenas.push({ id: doc.id, ...doc.data() });
        });

        res.status(200).json({ success: true, data: resenas });
    } catch (error) {
        next(error);
    }
};