import { supabase } from '../config/supabase.js';

// Verifica que el token JWT sea válido
export const verifyToken = async (req, res, next) => {
    try {
        let token = req.headers.authorization;
        if (!token) throw { statusCode: 401, message: 'No se proporcionó token de autenticación' };

        token = token.replace('Bearer ', '');

        // Validar token contra Supabase Auth
        const { data: { user }, error } = await supabase.auth.getUser(token);
        if (error || !user) throw { statusCode: 401, message: 'Token inválido o expirado' };

        // Buscar al usuario en nuestra tabla para adjuntar su ID corto y rol
        const { data: userData } = await supabase
            .from('usuarios')
            .select('usuario_id, rol_id, roles(nombre)')
            .eq('auth_uid', user.id)
            .single();

        req.user = {
            auth_uid: user.id,
            usuario_id: userData.usuario_id,
            rol_id: userData.rol_id,
            rol_nombre: userData.roles.nombre
        };

        next();
    } catch (error) {
        next(error);
    }
};

// Middleware para restringir acceso por roles (Ej: hasRole('anfitrion', 'administrador'))
export const hasRole = (...rolesPermitidos) => {
    return (req, res, next) => {
        if (!req.user || !rolesPermitidos.includes(req.user.rol_nombre)) {
            return next({ 
                statusCode: 403, 
                message: 'Acceso denegado: No tienes los permisos necesarios' 
            });
        }
        next();
    };
};