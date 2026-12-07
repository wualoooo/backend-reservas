import { supabase } from '../config/supabase.js';
import { db } from '../config/firebase.js';

export const crearReserva = async (req, res, next) => {
    try {
        const { propiedad_id, fecha_entrada, fecha_salida, numero_huespedes, metodo_pago, referencia_pasarela } = req.body;
        const huesped_id = req.user.usuario_id;

        // 1. Invocar la función RPC (Transacción ACID) en Supabase
        const { data: resultadoTransaccion, error: rpcError } = await supabase.rpc('crear_reserva_con_pago', {
            p_propiedad_id: propiedad_id,
            p_huesped_id: huesped_id,
            p_entrada: fecha_entrada,
            p_salida: fecha_salida,
            p_huespedes: numero_huespedes,
            p_metodo_pago: metodo_pago,
            p_referencia: referencia_pasarela || `ref_${Date.now()}` // Mock pasarela
        });

        if (rpcError) {
            // Manejamos las excepciones disparadas desde el RAISE EXCEPTION en SQL
            throw { statusCode: 400, message: rpcError.message };
        }

        // 2. Disparar notificaciones en tiempo real en Firestore
        try {
            // Buscamos al anfitrión de la propiedad para notificarle
            const { data: prop } = await supabase.from('propiedades').select('anfitrion_id, titulo').eq('propiedad_id', propiedad_id).single();
            
            if (prop) {
                const batch = db.batch();
                
                // Notificación para el anfitrión
                const notifAnfitrionRef = db.collection('notificaciones_actividad').doc();
                batch.set(notifAnfitrionRef, {
                    destinatario_id: prop.anfitrion_id,
                    tipo_evento: 'nueva_reserva',
                    titulo: '¡Tienes una nueva reserva!',
                    mensaje: `Han reservado tu espacio "${prop.titulo}" por ${resultadoTransaccion.noches} noche(s).`,
                    referencia_hibrida: { propiedad_id, reserva_id: resultadoTransaccion.reserva_id },
                    leida: false,
                    creado_en: new Date()
                });

                // Notificación para el huésped (opcional, sirve para el panel en tiempo real)
                const notifHuespedRef = db.collection('notificaciones_actividad').doc();
                batch.set(notifHuespedRef, {
                    destinatario_id: huesped_id,
                    tipo_evento: 'reserva_confirmada',
                    titulo: 'Reserva confirmada',
                    mensaje: `Tu reserva en "${prop.titulo}" está lista.`,
                    referencia_hibrida: { propiedad_id, reserva_id: resultadoTransaccion.reserva_id },
                    leida: false,
                    creado_en: new Date()
                });

                await batch.commit();
            }
        } catch (notifError) {
            // Si las notificaciones fallan, no cancelamos la reserva, solo lo registramos
            console.error("Fallo al enviar notificaciones (No crítico):", notifError);
        }

        res.status(201).json({
            success: true,
            message: 'Reserva y pago procesados correctamente',
            data: resultadoTransaccion
        });
    } catch (error) {
        next(error);
    }
};

export const verificarDisponibilidad = async (req, res, next) => {
    try {
        const { id } = req.params; // propiedad_id

        // Traemos las fechas ocupadas para bloquearlas en el calendario del frontend
        const { data: reservas, error } = await supabase
            .from('reservas')
            .select('fecha_entrada, fecha_salida')
            .eq('propiedad_id', id)
            .in('estado', ['confirmada', 'completada']);

        if (error) throw { statusCode: 500, message: 'Error al consultar disponibilidad' };

        res.status(200).json({
            success: true,
            data: reservas // El frontend usará esto para pintar los días en gris
        });
    } catch (error) {
        next(error);
    }
};

// [U]PDATE: Modificar fechas de la reserva
export const actualizarReserva = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { fecha_entrada, fecha_salida } = req.body;

        const { error } = await supabase
            .from('reservas')
            .update({ fecha_entrada, fecha_salida })
            .eq('reserva_id', id)
            .eq('huesped_id', req.user.usuario_id); // Solo el dueño de la reserva

        if (error) throw { statusCode: 500, message: 'Error al modificar fechas' };

        res.status(200).json({ success: true, message: 'Fechas actualizadas' });
    } catch (error) {
        next(error);
    }
};

// [D]ELETE: Cancelar y eliminar reserva
export const eliminarReserva = async (req, res, next) => {
    try {
        const { id } = req.params;

        // 1. Eliminamos el pago primero (por la regla de llave foránea en SQL)
        await supabase.from('pagos').delete().eq('reserva_id', id);

        // 2. Eliminamos la reserva
        const { error } = await supabase
            .from('reservas')
            .delete()
            .eq('reserva_id', id)
            .eq('huesped_id', req.user.usuario_id);

        if (error) throw { statusCode: 500, message: 'Error al cancelar reserva' };

        res.status(200).json({ success: true, message: 'Reserva eliminada' });
    } catch (error) {
        next(error);
    }
};

export const obtenerMisReservas = async (req, res, next) => {
    try {
        const huesped_id = req.user.usuario_id;
        
        // Hacemos un JOIN con la tabla propiedades para traer el título y ciudad
        const { data, error } = await supabase
            .from('reservas')
            .select(`
                *,
                propiedades (titulo, ciudad, pais)
            `)
            .eq('huesped_id', huesped_id)
            .order('fecha_entrada', { ascending: true });

        if (error) throw { statusCode: 500, message: 'Error al cargar tus viajes' };

        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};