// ============================================================
//  routes/cursos.js — CRUD de Cursos Complementarios (con JOIN)
//
//  Endpoints:
//    GET    /api/cursos        → Listar cursos con sus estudiantes
//    POST   /api/cursos        → Crear curso
//    PUT    /api/cursos/:id    → Actualizar curso / asociar estudiantes
//    DELETE /api/cursos/:id    → Eliminar curso
//
//  Permisos:
//    GET    → docente/administrativo ven todo; el estudiante SOLO ve los
//             cursos donde está inscrito y, dentro de cada curso, solo
//             a sí mismo (no puede ver a sus compañeros)
//    POST   → docente, administrativo
//    PUT    → docente, administrativo
//    DELETE → solo administrativo
//
//  EL JOIN: el curso guarda en "estudiantes" un arreglo con los _id de
//  la colección alumnos. populate() reemplaza esos _id por los datos del
//  alumno (internamente MongoDB hace una segunda consulta a "alumnos").
// ============================================================

const express  = require('express');
const mongoose = require('mongoose');
const router   = express.Router();

const CursoComplementario = require('../models/CursoComplementario');
const Alumno              = require('../models/Alumno');
const { verificarAuth, verificarRol } = require('../middleware/auth');

// Todas las rutas requieren sesión iniciada
router.use(verificarAuth);

// Solo estos campos del alumno se exponen en el join (nada de teléfono,
// dirección ni promedio de otros estudiantes)
const CAMPOS_ALUMNO = 'codigo nombre apellido programa semestre';

// Alumno vinculado al usuario en sesión (rol estudiante)
async function alumnoPropio(req) {
  const codigo = (req.usuario.codigoAlumno || '').toUpperCase();
  if (!codigo) return null;
  return Alumno.findOne({ codigo }).select('_id').lean();
}

// Valida la lista de estudiantes: ids válidos, existentes, sin repetir y dentro del cupo
async function validarEstudiantes(estudiantes, cupo) {
  const ids = [...new Set((estudiantes || []).map(String))];

  if (ids.some(id => !mongoose.isValidObjectId(id))) {
    return { error: 'La lista de estudiantes tiene identificadores no válidos.' };
  }
  if (ids.length) {
    const existentes = await Alumno.countDocuments({ _id: { $in: ids } });
    if (existentes !== ids.length) {
      return { error: 'Alguno de los estudiantes seleccionados no existe.' };
    }
  }
  if (cupo && ids.length > cupo) {
    return { error: `Se seleccionaron ${ids.length} estudiantes y el cupo máximo es ${cupo}.` };
  }
  return { ids };
}

const manejarErrores = (error, res, accion) => {
  if (error.code === 11000) {
    return res.status(400).json({ ok: false, mensaje: 'Ya existe un curso con ese código.' });
  }
  if (error.name === 'ValidationError') {
    const mensajes = Object.values(error.errors).map(e => e.message);
    return res.status(400).json({ ok: false, mensaje: mensajes.join(', ') });
  }
  console.error(`Error al ${accion} curso:`, error);
  res.status(500).json({ ok: false, mensaje: `Error al ${accion} el curso.` });
};

// ─────────────────────────────────────────────────────────────
//  GET /api/cursos
// ─────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const filtro = {};
    const esEstudiante = req.usuario.rol === 'estudiante';
    let propio = null;

    // ESTUDIANTE: solo los cursos donde está inscrito
    if (esEstudiante) {
      propio = await alumnoPropio(req);
      if (!propio) return res.json({ ok: true, total: 0, cursos: [] });
      filtro.estudiantes = propio._id;
    }

    let cursos = await CursoComplementario.find(filtro)
      .sort({ codigo: 1 })
      .populate('estudiantes', CAMPOS_ALUMNO)   // ← el JOIN con alumnos
      .lean();

    cursos = cursos.map(c => {
      const inscritos = c.estudiantes.length;
      return {
        ...c,
        totalInscritos: inscritos,
        // ESTUDIANTE: dentro del curso solo se muestra a sí mismo
        estudiantes: esEstudiante
          ? c.estudiantes.filter(e => String(e._id) === String(propio._id))
          : c.estudiantes
      };
    });

    res.json({ ok: true, total: cursos.length, cursos });
  } catch (error) {
    console.error('Error listando cursos:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al listar los cursos complementarios.' });
  }
});

// ─────────────────────────────────────────────────────────────
//  POST /api/cursos — Crear (docente, administrativo)
// ─────────────────────────────────────────────────────────────
router.post('/', verificarRol('docente', 'administrativo'), async (req, res) => {
  try {
    const { nombre, codigo, cupoMaximo, estudiantes } = req.body;

    const cupo = Number(cupoMaximo) || 30;
    const v = await validarEstudiantes(estudiantes, cupo);
    if (v.error) return res.status(400).json({ ok: false, mensaje: v.error });

    const curso = new CursoComplementario({ nombre, codigo, cupoMaximo: cupo, estudiantes: v.ids });
    await curso.save();
    const poblado = await curso.populate('estudiantes', CAMPOS_ALUMNO);

    res.status(201).json({ ok: true, mensaje: 'Curso creado exitosamente.', curso: poblado });
  } catch (error) {
    manejarErrores(error, res, 'crear');
  }
});

// ─────────────────────────────────────────────────────────────
//  PUT /api/cursos/:id — Actualizar (docente, administrativo)
// ─────────────────────────────────────────────────────────────
router.put('/:id', verificarRol('docente', 'administrativo'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ ok: false, mensaje: 'Identificador no válido.' });
    }

    const actual = await CursoComplementario.findById(req.params.id).lean();
    if (!actual) return res.status(404).json({ ok: false, mensaje: 'Curso no encontrado.' });

    const { nombre, codigo, cupoMaximo, estudiantes } = req.body;
    const cupo = cupoMaximo !== undefined ? (Number(cupoMaximo) || 30) : actual.cupoMaximo;

    // Solo se permiten estos campos (evita modificar otros desde el body)
    const cambios = {};
    if (nombre      !== undefined) cambios.nombre     = nombre;
    if (codigo      !== undefined) cambios.codigo     = codigo;
    if (cupoMaximo  !== undefined) cambios.cupoMaximo = cupo;

    const lista = estudiantes !== undefined ? estudiantes : actual.estudiantes;
    const v = await validarEstudiantes(lista, cupo);
    if (v.error) return res.status(400).json({ ok: false, mensaje: v.error });
    if (estudiantes !== undefined) cambios.estudiantes = v.ids;

    const actualizado = await CursoComplementario.findByIdAndUpdate(
      req.params.id, cambios, { new: true, runValidators: true }
    ).populate('estudiantes', CAMPOS_ALUMNO);

    res.json({ ok: true, mensaje: 'Curso actualizado exitosamente.', curso: actualizado });
  } catch (error) {
    manejarErrores(error, res, 'actualizar');
  }
});

// ─────────────────────────────────────────────────────────────
//  DELETE /api/cursos/:id — Eliminar (solo administrativo)
// ─────────────────────────────────────────────────────────────
router.delete('/:id', verificarRol('administrativo'), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ ok: false, mensaje: 'Identificador no válido.' });
    }

    const eliminado = await CursoComplementario.findByIdAndDelete(req.params.id);
    if (!eliminado) return res.status(404).json({ ok: false, mensaje: 'Curso no encontrado.' });

    res.json({ ok: true, mensaje: `Curso "${eliminado.nombre}" eliminado.` });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar el curso.' });
  }
});

module.exports = router;
