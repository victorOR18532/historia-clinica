const mongoose = require("mongoose");

const cursoComplementarioSchema = new mongoose.Schema(
  {
    nombre: { type: String, required: true, trim: true },
    codigo: { type: String, required: true, unique: true, trim: true },
    cupoMaximo: { type: Number, default: 30 },
    estudiantes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Alumno"
      }
    ]
  },
  { timestamps: true }
);

module.exports = mongoose.model("CursoComplementario", cursoComplementarioSchema);