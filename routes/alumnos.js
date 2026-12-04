// ============================================================
//  routes/alumnos.js — CRUD completo de Alumnos
//
//  Endpoints:
//    GET    /api/alumnos        → Listar todos los alumnos
//    GET    /api/alumnos/:id    → Obtener un alumno por ID
//    POST   /api/alumnos        → Crear nuevo alumno
//    PUT    /api/alumnos/:id    → Actualizar alumno
//    DELETE /api/alumnos/:id    → Eliminar alumno
//
//  Permisos:
//    GET    → todos los roles
//    POST   → docente, administrativo
//    PUT    → docente, administrativo
//    DELETE → solo administrativo
// ============================================================

const express = require('express');
const router  = express.Router();

const Alumno = require('../models/Alumno');
const { verificarAuth, verificarRol } = require('../middleware/auth');

// Todas las rutas de alumnos requieren autenticación
router.use(verificarAuth);

// ─────────────────────────────────────────────────────────────
//  GET /api/alumnos — Listar alumnos
//  Query params opcionales: ?buscar=texto  ?programa=X  ?activo=true
// ─────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { buscar, programa, activo } = req.query;

    // Construir filtro dinámico de MongoDB
    const filtro = {};

    if (buscar) {
      // Búsqueda insensible a mayúsculas con expresión regular
      filtro.$or = [
        { nombre:   { $regex: buscar, $options: 'i' } },
        { apellido: { $regex: buscar, $options: 'i' } },
        { codigo:   { $regex: buscar, $options: 'i' } }
      ];
    }

    if (programa) filtro.programa = programa;
    if (activo !== undefined) filtro.activo = activo === 'true';

    // find() retorna todos los documentos que coincidan con el filtro
    // sort() ordena por apellido ascendente
    const alumnos = await Alumno.find(filtro)
      .sort({ apellido: 1, nombre: 1 })
      .lean(); // lean() retorna objetos JS planos (más rápido)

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
    // findById() es equivalente a findOne({ _id: req.params.id })
    const alumno = await Alumno.findById(req.params.id).lean();

    if (!alumno) {
      return res.status(404).json({ ok: false, mensaje: 'Alumno no encontrado.' });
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
    // Asignar foto por defecto según género
    const datosAlumno = { ...req.body };
    if (!datosAlumno.foto) {
      datosAlumno.foto = datosAlumno.genero === 'F'
        ? 'fotos/default_mujer.svg'
        : 'fotos/default_hombre.svg';
    }

    // new Modelo(datos) crea la instancia — save() la guarda en MongoDB
    const alumno = new Alumno(datosAlumno);
    await alumno.save();

    res.status(201).json({
      ok: true,
      mensaje: 'Alumno creado exitosamente.',
      alumno
    });

  } catch (error) {
    // Error de clave duplicada (código ya existe)
    if (error.code === 11000) {
      return res.status(400).json({
        ok: false,
        mensaje: `El código "${req.body.codigo}" ya existe en la base de datos.`
      });
    }
    // Errores de validación del Schema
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
//  Requiere rol: docente o administrativo
// ─────────────────────────────────────────────────────────────
router.put('/:id', verificarRol('docente', 'administrativo'), async (req, res) => {
  try {
    // findByIdAndUpdate(id, cambios, opciones)
    // { new: true }     → retorna el documento ACTUALIZADO (no el anterior)
    // { runValidators } → aplica las validaciones del Schema al actualizar
    const alumno = await Alumno.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!alumno) {
      return res.status(404).json({ ok: false, mensaje: 'Alumno no encontrado.' });
    }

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
    // findByIdAndDelete() busca el documento y lo elimina en una operación
    const alumno = await Alumno.findByIdAndDelete(req.params.id);

    if (!alumno) {
      return res.status(404).json({ ok: false, mensaje: 'Alumno no encontrado.' });
    }

    res.json({
      ok: true,
      mensaje: `Alumno "${alumno.nombre} ${alumno.apellido}" eliminado.`,
      alumnoEliminado: alumno
    });

  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar el alumno.' });
  }
});

module.exports = router;
