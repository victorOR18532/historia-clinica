// ============================================================
//  seed-cursos.js — Crear cursos complementarios de prueba
//
//  Uso:  node seed-cursos.js
//        (el servidor NO necesita estar corriendo)
//
//  Requiere alumnos cargados (node seed.js). Crea 3 cursos y
//  asocia estudiantes a cada uno (guarda sus _id en "estudiantes").
//
//  ⚠️ Borra los cursos existentes y los vuelve a crear. Si ejecuta de
//  nuevo node seed.js (los alumnos reciben _id nuevos), ejecute también
//  este script.
// ============================================================

require('dotenv').config();
const mongoose = require('mongoose');
const Alumno   = require('./models/Alumno');
const CursoComplementario = require('./models/CursoComplementario');

const cursos = [
  { codigo: 'CC-101', nombre: 'Excel Avanzado',        cupoMaximo: 30, alumnos: ['2021001', '2019002', '2022013', '2020005'] },
  { codigo: 'CC-102', nombre: 'Inglés Conversacional', cupoMaximo: 25, alumnos: ['2021001', '2023019', '2021015'] },
  { codigo: 'CC-103', nombre: 'Introducción a Python', cupoMaximo: 20, alumnos: ['2019002', '2018004', '2020005'] }
];

async function seedCursos() {
  try {
    console.log('📡  Conectando a MongoDB...');
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/unicamacho');
    console.log('✅  Conectado a:', process.env.MONGO_URI);

    await CursoComplementario.init();

    const alumnosBD = await Alumno.find({}).select('_id codigo').lean();
    if (!alumnosBD.length) {
      console.log('⚠️   No hay alumnos. Ejecute primero: node seed.js');
      return;
    }
    const idPorCodigo = new Map(alumnosBD.map(a => [a.codigo, a._id]));

    const eliminados = await CursoComplementario.deleteMany({});
    console.log(`🗑️   Se eliminaron ${eliminados.deletedCount} cursos previos.`);

    for (const c of cursos) {
      const estudiantes = c.alumnos.map(cod => idPorCodigo.get(cod)).filter(Boolean);
      await new CursoComplementario({
        codigo: c.codigo, nombre: c.nombre, cupoMaximo: c.cupoMaximo, estudiantes
      }).save();
      console.log(`   • ${c.codigo} — ${c.nombre} (${estudiantes.length} estudiantes)`);
    }
    console.log(`✅  ${cursos.length} cursos creados.`);

  } catch (err) {
    console.error('❌  Error durante el seed de cursos:', err.message);
  } finally {
    await mongoose.disconnect();
    console.log('\n📴  Desconectado de MongoDB.');
  }
}

seedCursos();
