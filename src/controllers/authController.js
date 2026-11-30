import { supabase } from '../config/supabase.js';
import { generateId } from '../utils/generateId.js';

export const registro = async (req, res, next) => {
    try {
        const { email, password, nombre_completo, rol_id = 1 } = req.body;

        // 1. Crear usuario en el Auth Engine de Supabase (maneja seguridad y hashing)
        const { data: authData, error: authError } = await supabase.auth.admin.createUser({
            email,
            password,
            email_confirm: true // Lo auto-confirmamos para este proyecto académico
        });

        if (authError) throw { statusCode: 400, message: authError.message };

        // 2. Insertar el perfil en nuestra tabla pública 'usuarios'
        const usuario_id = generateId('usr');
        const { data: userData, error: dbError } = await supabase
            .from('usuarios')
            .insert([{
                usuario_id,
                auth_uid: authData.user.id,
                rol_id, // 1='huesped', 2='anfitrion', 3='administrador'
                nombre_completo,
                email,
                telefono: req.body.telefono || null,
                activo: true
            }])
            .select()
            .single();

        if (dbError) {
            // Rollback manual si falla la DB relacional
            await supabase.auth.admin.deleteUser(authData.user.id);
            throw { statusCode: 500, message: 'Error al crear el perfil de usuario', details: dbError };
        }

        res.status(201).json({
            success: true,
            message: 'Usuario registrado exitosamente',
            data: userData
        });
    } catch (error) {
        next(error);
    }
};

export const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        // 1. Validar credenciales con Supabase
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (authError) throw { statusCode: 401, message: 'Credenciales inválidas' };

        // 2. Obtener el perfil extendido desde nuestra tabla 'usuarios'
        const { data: userData, error: dbError } = await supabase
            .from('usuarios')
            .select('*, roles(nombre)')
            .eq('auth_uid', authData.user.id)
            .single();

        if (dbError || !userData) throw { statusCode: 404, message: 'Perfil de usuario no encontrado' };

        // Devolvemos el JWT de sesión y los datos del usuario
        res.status(200).json({
            success: true,
            data: {
                token: authData.session.access_token,
                usuario: userData
            }
        });
    } catch (error) {
        next(error);
    }
};