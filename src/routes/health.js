import { Router } from 'express';
import { supabase } from '../config/supabase.js';
import { db } from '../config/firebase.js';

const router = Router();

router.get('/health', async (req, res, next) => {
    try {
        // Prueba rápida a Supabase
        const { error: supabaseError } = await supabase.from('roles').select('rol_id').limit(1);
        
        // Prueba rápida a Firestore
        const firestoreCheck = await db.collection('detalles_propiedades').limit(1).get();

        res.status(200).json({
            status: 'ok',
            message: 'Servidor Orquestador en línea',
            connections: {
                supabase: supabaseError ? 'fallo' : 'ok',
                firestore: firestoreCheck ? 'ok' : 'fallo'
            },
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        next(error);
    }
});

export default router;