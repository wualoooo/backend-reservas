import { supabase } from '../config/supabase.js';
import { db } from '../config/firebase.js';
import { generateId } from '../utils/generateId.js';

export const crearPropiedad = async (req, res, next) => {
    try {
        const {
            titulo, tipo_espacio, ciudad, pais, precio_noche, capacidad_maxima, // Van a PostgreSQL
            descripcion_larga, ubicacion, amenidades, reglas_casa, galeria_multimedia // Van a Firestore
        } = req.body;

        const anfitrion_id = req.user.usuario_id;
        const propiedad_id = generateId('prop');

        // 1. Inserción en Supabase (Núcleo Relacional)
        const { data: propiedadSQL, error: sqlError } = await supabase
            .from('propiedades')
            .insert([{
                propiedad_id,
                anfitrion_id,
                titulo,
                tipo_espacio,
                ciudad,
                pais,
                precio_noche,
                capacidad_maxima,
                estado_publicacion: 'activo'
            }])
            .select()
            .single();

        if (sqlError) throw { statusCode: 500, message: 'Error al registrar propiedad en SQL', details: sqlError };

        // 2. Inserción en Firestore (Contenido Enriquecido)
        try {
            const docRef = db.collection('detalles_propiedades').doc(propiedad_id);
            await docRef.set({
                propiedad_id,
                anfitrion_id,
                descripcion_larga,
                ubicacion, // { direccion_exacta, coordenadas: { lat, lng } }
                amenidades, // { conectividad: [], cocina: [], ... }
                reglas_casa,
                galeria_multimedia: galeria_multimedia || [],
                metricas_cacheadas: { calificacion_promedio: 0, total_resenas: 0 },
                ultima_actualizacion: new Date()
            });
        } catch (firestoreError) {
            // Rollback manual si Firestore falla: Borramos lo insertado en PostgreSQL
            await supabase.from('propiedades').delete().eq('propiedad_id', propiedad_id);
            throw { statusCode: 500, message: 'Error al registrar detalles en NoSQL. Rollback ejecutado.', details: firestoreError };
        }

        res.status(201).json({
            success: true,
            message: 'Propiedad creada híbrida y exitosamente',
            data: {
                ...propiedadSQL,
                detalles_nosql: true
            }
        });
    } catch (error) {
        next(error);
    }
};

export const obtenerPropiedades = async (req, res, next) => {
    try {
        // 1. Obtener catálogo base desde Supabase
        const { data: propiedadesSQL, error } = await supabase
            .from('propiedades')
            .select('*')
            .eq('estado_publicacion', 'activo');

        if (error) throw { statusCode: 500, message: 'Error al consultar propiedades base' };
        if (propiedadesSQL.length === 0) return res.status(200).json({ success: true, data: [] });

        // 2. Obtener detalles enriquecidos desde Firestore
        const snapshot = await db.collection('detalles_propiedades').get();
        const detallesFirestore = {};
        snapshot.forEach(doc => {
            detallesFirestore[doc.id] = doc.data();
        });

        // 3. Cruce de datos (JOIN a nivel de API)
        const catalogoHibrido = propiedadesSQL.map(prop => ({
            ...prop,
            detalles: detallesFirestore[prop.propiedad_id] || null
        }));

        res.status(200).json({
            success: true,
            data: catalogoHibrido
        });
    } catch (error) {
        next(error);
    }
};

export const obtenerPropiedadPorId = async (req, res, next) => {
    try {
        const { id } = req.params;

        const { data: propiedadSQL, error } = await supabase
            .from('propiedades')
            .select('*')
            .eq('propiedad_id', id)
            .single();

        if (error || !propiedadSQL) throw { statusCode: 404, message: 'Propiedad no encontrada' };

        const docRef = await db.collection('detalles_propiedades').doc(id).get();
        const detalles = docRef.exists ? docRef.data() : null;

        res.status(200).json({
            success: true,
            data: { ...propiedadSQL, detalles }
        });
    } catch (error) {
        next(error);
    }
};

export const obtenerMisPropiedades = async (req, res, next) => {
    try {
        const anfitrion_id = req.user.usuario_id;
        
        // Filtramos directamente en PostgreSQL usando el ID del token
        const { data, error } = await supabase
            .from('propiedades')
            .select('*')
            .eq('anfitrion_id', anfitrion_id)
            .order('creado_en', { ascending: false });

        if (error) throw { statusCode: 500, message: 'Error al cargar tus propiedades' };

        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

// [U]PDATE: Actualizar Propiedad
export const actualizarPropiedad = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { titulo, precio_noche, descripcion_larga } = req.body;

        // 1. Actualizar núcleo relacional (SQL)
        const { error: sqlError } = await supabase
            .from('propiedades')
            .update({ titulo, precio_noche })
            .eq('propiedad_id', id)
            .eq('anfitrion_id', req.user.usuario_id); // Seguridad: solo el dueño puede editar

        if (sqlError) throw { statusCode: 500, message: 'Error SQL al actualizar' };

        // 2. Actualizar contenido enriquecido (NoSQL)
        await db.collection('detalles_propiedades').doc(id).update({
            descripcion_larga,
            ultima_actualizacion: new Date()
        });

        res.status(200).json({ success: true, message: 'Propiedad actualizada en la nube híbrida' });
    } catch (error) {
        next(error);
    }
};

// [D]ELETE: Eliminar Propiedad
export const eliminarPropiedad = async (req, res, next) => {
    try {
        const { id } = req.params;

        // 1. Eliminar detalles de Firestore (NoSQL)
        await db.collection('detalles_propiedades').doc(id).delete();

        // 2. Eliminar de Supabase (SQL)
        const { error: sqlError } = await supabase
            .from('propiedades')
            .delete()
            .eq('propiedad_id', id)
            .eq('anfitrion_id', req.user.usuario_id);

        if (sqlError) throw { statusCode: 500, message: 'Error SQL. Asegúrate de que la propiedad no tenga reservas activas.' };

        res.status(200).json({ success: true, message: 'Propiedad eliminada correctamente' });
    } catch (error) {
        next(error);
    }
};