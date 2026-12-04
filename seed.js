// ============================================================
//  seed.js — Importar datos iniciales a MongoDB
//
//  Uso:  node seed.js
//        (el servidor NO necesita estar corriendo)
// ============================================================

require('dotenv').config();
const mongoose = require('mongoose');
const Alumno   = require('./models/Alumno');
const alumnos  = require('./data/alumnos.json');

async function seed() {
  try {
    console.log('📡  Conectando a MongoDB...');
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unicamacho');
    console.log('✅  Conectado a:', process.env.MONGO_URI);

    // Eliminar alumnos existentes
    const deleted = await Alumno.deleteMany({});
    console.log(`🗑️   Se eliminaron ${deleted.deletedCount} alumnos previos.`);

    // Insertar los 20 alumnos de prueba
    const insertados = await Alumno.insertMany(alumnos);
    console.log(`✅  Se insertaron ${insertados.length} alumnos exitosamente.`);

    insertados.forEach(a => {
      console.log(`   • ${a.codigo} — ${a.nombre} ${a.apellido} (${a.programa}, sem. ${a.semestre})`);
    });

  } catch (err) {
    console.error('❌  Error durante el seed:', err.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n📴  Desconectado de MongoDB. Seed completado.');
  }
}

seed();
