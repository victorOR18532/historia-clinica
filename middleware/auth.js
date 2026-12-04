// ============================================================
//  middleware/auth.js — Verificación de sesión y permisos
//
//  CONCEPTO CLAVE:
//  Un middleware en Express es una función que se ejecuta
//  ANTES del controlador de la ruta. Intercepta la petición,
//  la valida, y decide si la deja pasar o la rechaza.
//
//  Flujo:
//  Request → [middleware auth] → [controlador ruta] → Response
// ============================================================

// Almacén en memoria de sesiones activas
// Estructura: { token: { usuarioId, nombre, rol, creadaEn } }
// NOTA PEDAGÓGICA: En producción real se usaría JWT o una BD.
const sesionesActivas = new Map();

// ─── Crear sesión (llamado al hacer login exitoso) ────────────
const crearSesion = (token, datosUsuario) => {
  sesionesActivas.set(token, {
    ...datosUsuario,
    creadaEn: new Date()
  });
};

// ─── Destruir sesión (llamado al hacer logout) ────────────────
const destruirSesion = (token) => {
  sesionesActivas.delete(token);
};

// ─── Middleware: verificar que el usuario está autenticado ────
const verificarAuth = (req, res, next) => {
  // El token viene en el header Authorization: "Bearer <token>"
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      ok: false,
      mensaje: 'Acceso denegado. Inicie sesión primero.'
    });
  }

  const token = authHeader.split(' ')[1];
  const sesion = sesionesActivas.get(token);

  if (!sesion) {
    return res.status(401).json({
      ok: false,
      mensaje: 'Sesión inválida o expirada. Inicie sesión nuevamente.'
    });
  }

  // Adjuntar datos del usuario al objeto request para uso en rutas
  req.usuario = sesion;
  req.token   = token;

  next(); // ✅ Pasar al siguiente middleware o controlador
};

// ─── Middleware: verificar rol específico ─────────────────────
// Uso: verificarRol('administrativo')  o  verificarRol('docente', 'administrativo')
const verificarRol = (...rolesPermitidos) => {
  return (req, res, next) => {
    if (!req.usuario) {
      return res.status(401).json({ ok: false, mensaje: 'No autenticado.' });
    }

    if (!rolesPermitidos.includes(req.usuario.rol)) {
      return res.status(403).json({
        ok: false,
        mensaje: `Acceso denegado. Se requiere rol: ${rolesPermitidos.join(' o ')}.`,
        rolActual: req.usuario.rol
      });
    }

    next();
  };
};

module.exports = { sesionesActivas, crearSesion, destruirSesion, verificarAuth, verificarRol };
