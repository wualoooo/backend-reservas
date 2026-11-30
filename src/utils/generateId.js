import crypto from 'crypto';

export const generateId = (prefix) => {
    // Genera un ID corto seguro, ej: usr_8f3a2b1c
    const randomStr = crypto.randomBytes(4).toString('hex');
    return `${prefix}_${randomStr}`;
};