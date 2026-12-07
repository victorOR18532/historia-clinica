const express = require("express");
const router = express.Router();
const CursoComplementario = require("../models/CursoComplementario");

// Listar cursos con join (populate) a los estudiantes inscritos
router.get("/", async (req, res) => {
  try {
    const cursos = await CursoComplementario.find().populate("estudiantes");
    res.json(cursos);
  } catch (error) {
    res.status(500).json({ message: "Error al listar cursos complementarios" });
  }
});

// Crear curso complementario
router.post("/", async (req, res) => {
  try {
    const nuevoCurso = new CursoComplementario(req.body);
    const guardado = await nuevoCurso.save();
    const poblado = await guardado.populate("estudiantes");
    res.status(201).json(poblado);
  } catch (error) {
    res.status(400).json({ message: "Error al crear curso complementario" });
  }
});

// Asociar o actualizar estudiantes de un curso
router.put("/:id", async (req, res) => {
  try {
    const actualizado = await CursoComplementario.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate("estudiantes");

    if (!actualizado) {
      return res.status(404).json({ message: "Curso no encontrado" });
    }
    res.json(actualizado);
  } catch (error) {
    res.status(400).json({ message: "Error al actualizar curso" });
  }
});

// Eliminar curso
router.delete("/:id", async (req, res) => {
  try {
    const eliminado = await CursoComplementario.findByIdAndDelete(req.params.id);
    if (!eliminado) {
      return res.status(404).json({ message: "Curso no encontrado" });
    }
    res.json({ message: "Curso eliminado" });
  } catch (error) {
    res.status(500).json({ message: "Error al eliminar curso" });
  }
});

module.exports = router;