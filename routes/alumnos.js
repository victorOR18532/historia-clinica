// ============================================================
//  routes/alumnos.js — CRUD completo de Alumnos
//
//  Endpoints:
//    GET    /api/alumnos        → Listar alumnos (propio si es estudiante; todos si es docente/administrativo)
//    GET    /api/alumnos/:id    → Obtener un alumno por ID (validando propiedad si es estudiante)
//    POST   /api/alumnos        → Crear nuevo alumno
//    PUT    /api/alumnos/:id    → Actualizar alumno (docente/administrativo o el propio estudiante)
//    DELETE /api/alumnos/:id    → Eliminar alumno
//
//  Permisos:
//    GET    → todos los roles (estudiante restringido a su registro)
//    POST   → docente, administrativo
//    PUT    → docente, administrativo (y propio estudiante sobre su registro)
//    DELETE → solo administrativo
// ============================================================

const express = require('express');
const router  = express.Router();

const Alumno = require('../models/Alumno');
const CursoComplementario = require('../models/CursoComplementario');
const { verificarAuth, verificarRol } = require('../middleware/auth');

// Todas las rutas de alumnos requieren autenticación
router.use(verificarAuth);

// Obtiene el usuario autenticado según cómo lo adjunte middleware/auth.js
function obtenerUsuario(req) {
  // middleware/auth.js adjunta la sesión en req.usuario
  const u = req.usuario || req.user || (req.session && req.session.user) || null;

  // El login guarda en la sesión el campo codigoAlumno (vínculo usuario → alumno).
  // Se expone como "codigo" para que el filtro de propiedad lo encuentre.
  if (u && !u.codigo && u.codigoAlumno) {
    return { ...u, codigo: u.codigoAlumno };
  }
  return u;
}

function esEstudiante(rol) {
  return String(rol || '').toLowerCase() === 'estudiante';
}

// Verifica si un documento de Alumno pertenece al usuario autenticado
function esPropioAlumno(usuario, alumno) {
  if (!usuario || !alumno) return false;

  const idAlumno = String(alumno._id);
  if (usuario.alumnoId && String(usuario.alumnoId) === idAlumno) return true;
  if (usuario.alumno && String(usuario.alumno) === idAlumno) return true;
  if (usuario.codigo && alumno.codigo && String(usuario.codigo) === String(alumno.codigo)) return true;
  if (usuario.correo && alumno.correo && String(usuario.correo).toLowerCase() === String(alumno.correo).toLowerCase()) return true;
  if (usuario.email && alumno.correo && String(usuario.email).toLowerCase() === String(alumno.correo).toLowerCase()) return true;

  return false;
}

// Construye la condición de propiedad para filtrar en MongoDB cuando el rol es estudiante
function construirFiltroPropio(usuario) {
  const condiciones = [];
  if (usuario.alumnoId) condiciones.push({ _id: usuario.alumnoId });
  if (usuario.alumno) condiciones.push({ _id: usuario.alumno });
  if (usuario.codigo) condiciones.push({ codigo: usuario.codigo });
  if (usuario.correo) condiciones.push({ correo: usuario.correo });
  if (usuario.email) condiciones.push({ correo: usuario.email });

  if (condiciones.length === 0) {
    return { _id: null };
  }
  return condiciones.length === 1 ? condiciones[0] : { $or: condiciones };
}

// ─────────────────────────────────────────────────────────────
//  GET /api/alumnos — Listar alumnos
//  Query params opcionales: ?buscar=texto  ?programa=X  ?activo=true
// ─────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const usuario = obtenerUsuario(req);
    if (!usuario) {
      return res.status(401).json({ ok: false, mensaje: 'Usuario no autenticado.' });
    }

    const { buscar, programa, activo } = req.query;
    const condiciones = [];

    // Si es estudiante, restringir estrictamente a su propio registro
    if (esEstudiante(usuario.rol)) {
      condiciones.push(construirFiltroPropio(usuario));
    }

    if (buscar) {
      condiciones.push({
        $or: [
          { nombre:   { $regex: buscar, $options: 'i' } },
          { apellido: { $regex: buscar, $options: 'i' } },
          { codigo:   { $regex: buscar, $options: 'i' } }
        ]
      });
    }

    if (programa) condiciones.push({ programa });
    if (activo !== undefined) condiciones.push({ activo: activo === 'true' });

    const filtro = condiciones.length > 0 ? { $and: condiciones } : {};

    const alumnos = await Alumno.find(filtro)
      .sort({ apellido: 1, nombre: 1 })
      .lean();

    res.json({ ok: true, total: alumnos.length, alumnos });

  } catch (error) {
    console.error('Error listando alumnos:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al obtener alumnos.' });
  }
});

// ─────────────────────────────────────────────────────────────
//  GET /api/alumnos/:id — Obtener un alumno por su _id de MongoDB
// ─────────────────────────────────────────────────────────────
router.get('/:id', async (req, res) => {
  try {
    const usuario = obtenerUsuario(req);
    if (!usuario) {
      return res.status(401).json({ ok: false, mensaje: 'Usuario no autenticado.' });
    }

    const alumno = await Alumno.findById(req.params.id).lean();

    if (!alumno) {
      return res.status(404).json({ ok: false, mensaje: 'Alumno no encontrado.' });
    }

    if (esEstudiante(usuario.rol) && !esPropioAlumno(usuario, alumno)) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para consultar la información de otro estudiante.'
      });
    }

    res.json({ ok: true, alumno });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener el alumno.' });
  }
});

// ─────────────────────────────────────────────────────────────
//  POST /api/alumnos — Crear nuevo alumno
//  Requiere rol: docente o administrativo
// ─────────────────────────────────────────────────────────────
router.post('/', verificarRol('docente', 'administrativo'), async (req, res) => {
  try {
    const datosAlumno = { ...req.body };
    if (!datosAlumno.foto) {
      datosAlumno.foto = datosAlumno.genero === 'F'
        ? 'fotos/default_mujer.svg'
        : 'fotos/default_hombre.svg';
    }

    const alumno = new Alumno(datosAlumno);
    await alumno.save();

    res.status(201).json({
      ok: true,
      mensaje: 'Alumno creado exitosamente.',
      alumno
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        ok: false,
        mensaje: `El código "${req.body.codigo}" ya existe en la base de datos.`
      });
    }
    if (error.name === 'ValidationError') {
      const mensajes = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ ok: false, mensaje: mensajes.join(', ') });
    }
    console.error('Error creando alumno:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al crear el alumno.' });
  }
});

// ─────────────────────────────────────────────────────────────
//  PUT /api/alumnos/:id — Actualizar alumno
//  Permite docente/administrativo o al propio estudiante sobre su registro
// ─────────────────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
  try {
    const usuario = obtenerUsuario(req);
    if (!usuario) {
      return res.status(401).json({ ok: false, mensaje: 'Usuario no autenticado.' });
    }

    const alumnoExistente = await Alumno.findById(req.params.id);
    if (!alumnoExistente) {
      return res.status(404).json({ ok: false, mensaje: 'Alumno no encontrado.' });
    }

    const rol = String(usuario.rol || '').toLowerCase();
    const tieneRolEdicion = ['docente', 'administrativo', 'admin', 'profesor'].includes(rol);
    const esPropio = esEstudiante(rol) && esPropioAlumno(usuario, alumnoExistente);

    if (!tieneRolEdicion && !esPropio) {
      return res.status(403).json({
        ok: false,
        mensaje: 'No tienes permiso para actualizar este registro.'
      });
    }

    // Evitar que un estudiante modifique campos sensibles como codigo o rol/activo si no corresponde
    let datosActualizar = { ...req.body };
    if (esPropio && !tieneRolEdicion) {
      // El estudiante solo puede cambiar sus datos de contacto; no su promedio,
      // código, estado ni programa.
      const permitidos = ['direccion', 'edad'];
      datosActualizar = Object.fromEntries(
        Object.entries(datosActualizar).filter(([campo]) => permitidos.includes(campo))
      );
    }

    const alumno = await Alumno.findByIdAndUpdate(
      req.params.id,
      datosActualizar,
      { new: true, runValidators: true }
    );

    res.json({
      ok: true,
      mensaje: 'Alumno actualizado exitosamente.',
      alumno
    });

  } catch (error) {
    if (error.name === 'ValidationError') {
      const mensajes = Object.values(error.errors).map(e => e.message);
      return res.status(400).json({ ok: false, mensaje: mensajes.join(', ') });
    }
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar el alumno.' });
  }
});

// ─────────────────────────────────────────────────────────────
//  DELETE /api/alumnos/:id — Eliminar alumno
//  Requiere rol: solo administrativo
// ─────────────────────────────────────────────────────────────
router.delete('/:id', verificarRol('administrativo'), async (req, res) => {
  try {
    const alumno = await Alumno.findByIdAndDelete(req.params.id);

    if (!alumno) {
      return res.status(404).json({ ok: false, mensaje: 'Alumno no encontrado.' });
    }

    // Integridad referencial: se quita al alumno de los cursos donde estaba
    // inscrito (MongoDB no lo hace solo, como sí haría una FK en SQL).
    const { modifiedCount } = await CursoComplementario.updateMany(
      { estudiantes: alumno._id },
      { $pull: { estudiantes: alumno._id } }
    );

    res.json({
      ok: true,
      mensaje: `Alumno "${alumno.nombre} ${alumno.apellido}" eliminado (retirado de ${modifiedCount} cursos).`,
      alumnoEliminado: alumno
    });

  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar el alumno.' });
  }
});

module.exports = router;