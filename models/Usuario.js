// ============================================================
//  models/Usuario.js — Schema Mongoose para la colección "usuarios"
//
//  CONCEPTO CLAVE:
//  Un Schema de Mongoose define la ESTRUCTURA de los documentos
//  que se almacenarán en MongoDB. Aunque MongoDB es schema-less,
//  Mongoose nos permite definir una estructura para validación.
// ============================================================

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

// ─── Definición del Schema ───────────────────────────────────
const usuarioSchema = new mongoose.Schema(
  {
    // Nombre de usuario único para el login
    username: {
      type: String,
      required: [true, 'El username es obligatorio'],
      unique: true,
      trim: true,          // Elimina espacios al inicio/fin
      lowercase: true      // Guarda siempre en minúsculas
    },

    // Contraseña (se guarda hasheada con bcrypt, NUNCA en texto plano)
    password: {
      type: String,
      required: [true, 'La contraseña es obligatoria'],
      minlength: 6
    },

    // Nombre completo para mostrar en la interfaz
    nombre: {
      type: String,
      required: true,
      trim: true
    },

    // Rol del usuario — controla los permisos en el sistema
    rol: {
      type: String,
      enum: ['estudiante', 'docente', 'administrativo'], // Solo estos valores
      required: true
    },

    // Código del alumno vinculado (solo para el rol "estudiante").
    // Une al usuario con su documento de la colección "alumnos" para que
    // un estudiante solo pueda ver SU propia información.
    codigoAlumno: {
      type: String,
      trim: true,
      uppercase: true,
      default: ''
    },

    // Estado del usuario
    activo: {
      type: Boolean,
      default: true
    }
  },
  {
    // timestamps: true agrega automáticamente creadoEn y actualizadoEn
    timestamps: { createdAt: 'creadoEn', updatedAt: 'actualizadoEn' }
  }
);

// ─── Middleware pre-save: hashear la contraseña ──────────────
// Este middleware se ejecuta ANTES de guardar en MongoDB.
// Convierte la contraseña en texto plano a un hash seguro.
usuarioSchema.pre('save', async function (next) {
  // Solo hashear si la contraseña fue modificada (evita re-hashear)
  if (!this.isModified('password')) return next();

  // Generar salt y hashear (10 rondas = balance seguridad/velocidad)
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ─── Método de instancia: verificar contraseña ───────────────
// Se puede llamar como: usuario.verificarPassword('miClave')
usuarioSchema.methods.verificarPassword = async function (passwordIngresada) {
  return await bcrypt.compare(passwordIngresada, this.password);
};

// ─── Exportar el modelo ──────────────────────────────────────
// mongoose.model('Usuario', schema) crea el modelo y lo vincula
// a la colección "usuarios" en MongoDB (nombre en plural y minúsculas)
module.exports = mongoose.model('Usuario', usuarioSchema);
