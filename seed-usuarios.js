// ============================================================
//  seed-usuarios.js — Crear los usuarios de prueba (uno por rol)
//
//  Uso:  node seed-usuarios.js
//        (el servidor NO necesita estar corriendo)
//
//  Crea (o recrea) estos usuarios, todos con contraseña "demo1234":
//    estudiante1  → rol estudiante (alumno 2021001)
//    estudiante2  → rol estudiante (alumno 2019002)
//    docente1     → rol docente
//    admin1       → rol administrativo
//
//  La contraseña se guarda cifrada automáticamente por el
//  middleware pre('save') de models/Usuario.js (bcrypt).
// ============================================================

require('dotenv').config();
const mongoose = require('mongoose');
const Usuario  = require('./models/Usuario');

const usuarios = [
  // codigoAlumno vincula al usuario con su documento en la colección "alumnos"
  { username: 'estudiante1', password: 'demo1234', nombre: 'María Fernanda González', rol: 'estudiante', codigoAlumno: '2021001' },
  { username: 'estudiante2', password: 'demo1234', nombre: 'Carlos Andrés Martínez',  rol: 'estudiante', codigoAlumno: '2019002' },
  { username: 'docente1',    password: 'demo1234', nombre: 'Profesor Demo',       rol: 'docente' },
  { username: 'admin1',      password: 'demo1234', nombre: 'Administrativo Demo', rol: 'administrativo' }
];

async function seedUsuarios() {
  try {
    console.log('📡  Conectando a MongoDB...');
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unicamacho');
    console.log('✅  Conectado a:', process.env.MONGO_URI);

    for (const datos of usuarios) {
      // Si ya existe, se elimina para recrearlo con la contraseña de prueba
      await Usuario.deleteOne({ username: datos.username });

      // new + save() → dispara el pre('save') que hashea la contraseña
      await new Usuario(datos).save();
      console.log(`   • ${datos.username.padEnd(12)} — rol: ${datos.rol}${datos.codigoAlumno ? ' — alumno ' + datos.codigoAlumno : ''}`);
    }

    console.log(`✅  ${usuarios.length} usuarios creados. Contraseña de todos: demo1234`);

  } catch (err) {
    console.error('❌  Error creando usuarios:', err.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n📴  Desconectado de MongoDB.');
  }
}

seedUsuarios();
