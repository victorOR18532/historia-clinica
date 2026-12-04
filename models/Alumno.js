// ============================================================
//  models/Alumno.js — Schema Mongoose para la colección "alumnos"
//
//  Este modelo refleja exactamente los documentos que hemos
//  explorado en mongosh y MongoDB Compass durante la clase.
// ============================================================

const mongoose = require('mongoose');

// ─── Schema de Dirección (documento embebido) ────────────────
// MongoDB permite ANIDAR documentos dentro de otros documentos.
// Esto es una de las ventajas clave sobre las BD relacionales:
// no necesitamos una tabla separada para "direcciones".
const direccionSchema = new mongoose.Schema({
  ciudad:   { type: String, default: 'Cali' },
  barrio:   { type: String, default: '' },
  telefono: { type: String, default: '' }
}, { _id: false }); // _id: false porque es un subdocumento

// ─── Schema Principal del Alumno ─────────────────────────────
const alumnoSchema = new mongoose.Schema(
  {
    codigo: {
      type: String,
      required: [true, 'El código del alumno es obligatorio'],
      unique: true,
      uppercase: true,
      trim: true
    },
    nombre: {
      type: String,
      required: [true, 'El nombre es obligatorio'],
      trim: true
    },
    apellido: {
      type: String,
      required: [true, 'El apellido es obligatorio'],
      trim: true
    },
    genero: {
      type: String,
      enum: ['M', 'F'],
      required: true
    },
    edad: {
      type: Number,
      min: 15,
      max: 60
    },
    programa: {
      type: String,
      required: true,
      enum: [
        'Ingeniería de Sistemas',
        'Ingeniería Industrial',
        'Ingeniería Electrónica',
        'Administración de Empresas',
        'Contaduría Pública'
      ]
    },
    semestre: {
      type: Number,
      min: 1,
      max: 10
    },
    promedio: {
      type: Number,
      min: 0,
      max: 5,
      default: 0
    },
    activo: {
      type: Boolean,
      default: true
    },
    // Array de materias — almacenado directamente en el documento
    materias: {
      type: [String],
      default: []
    },
    // Documento embebido de dirección
    direccion: {
      type: direccionSchema,
      default: () => ({})
    },
    // Ruta de la foto (relativa a /fotos/)
    foto: {
      type: String,
      default: ''
    }
  },
  {
    timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
  }
);

// ─── Virtual: nombre completo ─────────────────────────────────
// Los "virtuals" son campos calculados que NO se guardan en MongoDB
// pero están disponibles en el objeto JavaScript.
alumnoSchema.virtual('nombreCompleto').get(function () {
  return `${this.nombre} ${this.apellido}`;
});

module.exports = mongoose.model('Alumno', alumnoSchema);
