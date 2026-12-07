// ============================================================
//  routes/auth.js — Rutas de Autenticación
//
//  Endpoints:
//    POST /api/auth/login   → Iniciar sesión
//    POST /api/auth/logout  → Cerrar sesión
//    GET  /api/auth/me      → Obtener usuario actual
// ============================================================

const express = require('express');
const router  = express.Router();
const { v4: uuidv4 } = require('uuid'); // Para generar tokens únicos

const Usuario = require('../models/Usuario');
const { crearSesion, destruirSesion, verificarAuth } = require('../middleware/auth');

// ─────────────────────────────────────────────────────────────
//  POST /api/auth/login
//  Body: { username, password, rol }
// ─────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { username, password, rol } = req.body;

    // 1. Validar que se enviaron los campos requeridos
    if (!username || !password || !rol) {
      return res.status(400).json({
        ok: false,
        mensaje: 'Usuario, contraseña y rol son obligatorios.'
      });
    }

    // 2. Buscar el usuario en MongoDB
    // findOne() retorna el primer documento que coincida con el filtro
    const usuario = await Usuario.findOne({ username: username.toLowerCase() });

    if (!usuario) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Usuario no encontrado. Verifique sus credenciales.'
      });
    }

    // 3. Verificar que el usuario está activo
    if (!usuario.activo) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Usuario inactivo. Contacte al administrador.'
      });
    }

    // 4. Verificar que el rol seleccionado coincide con el rol del usuario
    if (usuario.rol !== rol) {
      return res.status(401).json({
        ok: false,
        mensaje: `El usuario no tiene el rol "${rol}". Su rol es: ${usuario.rol}.`
      });
    }

    // 5. Verificar la contraseña (bcrypt compara con el hash)
    const passwordValida = await usuario.verificarPassword(password);
    if (!passwordValida) {
      return res.status(401).json({
        ok: false,
        mensaje: 'Contraseña incorrecta.'
      });
    }

    // 6. Crear token de sesión único
    const token = uuidv4();

    // 7. Registrar la sesión en memoria
    crearSesion(token, {
      usuarioId: usuario._id.toString(),
      nombre:    usuario.nombre,
      username:  usuario.username,
      rol:       usuario.rol,
      codigoAlumno: usuario.codigoAlumno || ''   // vínculo con la colección alumnos
    });

    // 8. Responder con el token y datos del usuario
    res.json({
      ok: true,
      mensaje: `Bienvenido, ${usuario.nombre}`,
      token,
      usuario: {
        nombre:   usuario.nombre,
        username: usuario.username,
        rol:      usuario.rol,
        codigoAlumno: usuario.codigoAlumno || ''
      }
    });

  } catch (error) {
    console.error('Error en login:', error);
    res.status(500).json({ ok: false, mensaje: 'Error interno del servidor.' });
  }
});

// ─────────────────────────────────────────────────────────────
//  POST /api/auth/logout
//  Header: Authorization: Bearer <token>
// ─────────────────────────────────────────────────────────────
router.post('/logout', verificarAuth, (req, res) => {
  destruirSesion(req.token);
  res.json({ ok: true, mensaje: 'Sesión cerrada correctamente.' });
});

// ─────────────────────────────────────────────────────────────
//  GET /api/auth/me — Verificar sesión activa
//  Header: Authorization: Bearer <token>
// ─────────────────────────────────────────────────────────────
router.get('/me', verificarAuth, (req, res) => {
  res.json({ ok: true, usuario: req.usuario });
});

module.exports = router;
