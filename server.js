// ============================================================
//  server.js — Punto de entrada principal de la aplicación
//  Universidad Antonio José Camacho
//  Ingeniería del Software III — Integración MongoDB
// ============================================================

// 1. Cargar variables de entorno desde .env
require('dotenv').config();

// 2. Importar dependencias
const express      = require('express');  // Framework web
const mongoose     = require('mongoose'); // ODM para MongoDB
const path         = require('path');     // Manejo de rutas del sistema de archivos
const cursosRoutes = require('./routes/cursos');

// 3. Crear la aplicación Express
const app  = express();
const PORT = process.env.PORT || 3000;

// ─────────────────────────────────────────────────────────────
//  MIDDLEWARE GLOBAL
// ─────────────────────────────────────────────────────────────

// Parsear cuerpos JSON (para recibir datos del frontend via fetch)
app.use(express.json());

// Parsear cuerpos URL-encoded (formularios HTML clásicos)
app.use(express.urlencoded({ extended: true }));

// Servir archivos estáticos desde la carpeta public/
// HTML, CSS, JS del frontend y la carpeta fotos/
app.use(express.static(path.join(__dirname, 'public')));

// ─────────────────────────────────────────────────────────────
//  CONEXIÓN A MONGODB
// ─────────────────────────────────────────────────────────────
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ Conectado a MongoDB');
    console.log('   Base de datos: unicamacho');
    console.log('   URI:', process.env.MONGO_URI);
  })
  .catch(err => {
    console.error('❌ Error conectando a MongoDB:', err.message);
    console.error('   Asegúrese de que el servicio MongoDB esté corriendo.');
    process.exit(1); // Detener el servidor si no hay conexión
  });

// ─────────────────────────────────────────────────────────────
//  RUTAS DE LA API (Backend)
// ─────────────────────────────────────────────────────────────

// Rutas de autenticación: /api/auth/login  /api/auth/logout
app.use('/api/auth', require('./routes/auth'));

// Rutas del CRUD de alumnos: /api/alumnos
app.use('/api/alumnos', require('./routes/alumnos'));

// Rutas del CRUD de cursos complementarios: /api/cursos
app.use('/api/cursos', cursosRoutes);

// ─────────────────────────────────────────────────────────────
//  RUTA RAÍZ → redirige al login
// ─────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.redirect('/login.html');
});

// ─────────────────────────────────────────────────────────────
//  INICIAR EL SERVIDOR
// ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('🚀 Servidor ProyetoMongoDB corriendo');
  console.log(`   URL: http://localhost:${PORT}`);
  console.log('');
});