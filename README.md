# Sistema UniCamacho — MongoDB Demo
### Ingeniería del Software III — UNIAJC

## Inicio rápido

> ¿Las dependencias ya están instaladas? Vea **[EJECUTAR.md](EJECUTAR.md)**: cómo ejecutar el proyecto desde PowerShell, paso a paso.

### 1. Instalar dependencias
```bash
npm install
```

### 2. Crear usuarios de prueba
```bash
node seed-usuarios.js
```
Crea `estudiante1`, `docente1` y `admin1` (contraseña `demo1234`). Para crear usuarios
desde Compass, vea la sección **[Usuarios de prueba y creación de usuarios](#usuarios-de-prueba-y-creación-de-usuarios)** más abajo.

### 3. Importar alumnos de prueba
**Opción A — Desde el código:**
```bash
node seed.js
```

**Opción B — Desde Compass:**
Colección `alumnos` → "Add Data" → "Import JSON" → seleccionar `data/alumnos.json`

### 4. Iniciar el servidor
```bash
npm start          # Producción
npm run dev        # Desarrollo (recarga automática)
```

### 5. Abrir la aplicación
Navegador → http://localhost:3000

## Roles disponibles
| Rol | Puede |
|-----|-------|
| estudiante | Ver alumnos |
| docente | Ver + Crear + Editar |
| administrativo | Todo + Eliminar |

## Estructura
```
server.js          → Servidor Express
models/            → Schemas Mongoose (Usuario, Alumno)
middleware/        → Autenticación por token
routes/            → API REST (auth, alumnos)
public/            → Frontend HTML/CSS/JS
data/alumnos.json  → 20 alumnos de prueba
seed.js            → Script de carga inicial de alumnos
seed-usuarios.js   → Crea los 3 usuarios de prueba (uno por rol)
```

## Usuarios de prueba y creación de usuarios

### Usuarios de prueba (uno por rol)
Todos tienen la contraseña **`demo1234`**. En el login se debe seleccionar el mismo rol del usuario.

| Usuario | Contraseña | Rol a seleccionar | Permisos |
|---------|------------|-------------------|----------|
| `estudiante1` | `demo1234` | estudiante | Ver alumnos |
| `docente1` | `demo1234` | docente | Ver + Crear + Editar |
| `admin1` | `demo1234` | administrativo | Todo + Eliminar |

> En Compass el campo `password` no muestra `demo1234` sino un **hash** (`$2a$10$...`).
> Esto es correcto: bcrypt es de una sola vía y la contraseña original no se puede recuperar.
> Si se olvida una contraseña, se genera un hash nuevo y se reemplaza el campo `password`.

### ¿Por qué no basta con escribir la contraseña en Compass?
MongoDB **no encripta** las contraseñas por sí solo. El cifrado lo hace el código del
proyecto (`pre('save')` en `models/Usuario.js`), y ese código **solo se ejecuta cuando el
usuario se guarda desde Node.js/Mongoose**. Compass escribe directamente en la base de
datos, así que si se digita `"password": "miClave123"` queda en texto plano y el login
fallará con *"Contraseña incorrecta"*, porque `bcrypt.compare` espera un hash.

### Crear un nuevo usuario desde MongoDB Compass — paso a paso

**Paso 1 — Generar el hash de la contraseña.**
Abra una terminal (PowerShell) **dentro de la carpeta del proyecto** y ejecute,
reemplazando `miClave123` por la contraseña deseada (mínimo 6 caracteres):
```bash
node -e "console.log(require('bcryptjs').hashSync('miClave123', 10))"
```
La terminal mostrará algo como:
```
$2a$10$W79F2UN7PNHabnavfoTWv.eKqMHDtkTiIqTqqV1ArSeZejhhCu0o.
```
Copie ese texto completo. *(Alternativa sin terminal: https://bcrypt-generator.com/ con 10 rondas.)*

**Paso 2 — Abrir Compass y conectarse.**
Abra MongoDB Compass → en *URI* escriba `mongodb://localhost:27017` → **Connect**.

**Paso 3 — Ir a la colección `usuarios`.**
En el panel izquierdo: base de datos **`unicamacho`** → colección **`usuarios`**.

**Paso 4 — Insertar el documento.**
Clic en **ADD DATA** → **Insert Document** → borre el contenido de ejemplo y pegue:
```json
{
  "username": "nuevo1",
  "password": "$2a$10$...PEGAR_AQUI_EL_HASH_DEL_PASO_1...",
  "nombre": "Nombre Completo del Usuario",
  "rol": "docente",
  "activo": true
}
```
Clic en **Insert**.

Reglas de los campos:
- `username`: en **minúsculas** y sin repetir (el login convierte a minúsculas lo que se digite).
- `password`: el **hash** del Paso 1, nunca la contraseña en texto plano.
- `rol`: exactamente uno de `estudiante`, `docente` o `administrativo`.
- `activo`: `true` (si es `false`, el login responde *"Usuario inactivo"*).

**Paso 5 — Probar en el navegador.**
Abra http://localhost:3000 → digite el usuario (`nuevo1`), la contraseña **en texto
normal** (`miClave123`, no el hash) y seleccione el rol correspondiente → **Ingresar**.

### Ejemplo listo para copiar (contraseña `demo1234`)
```json
{
  "username": "docente2",
  "password": "$2a$10$W79F2UN7PNHabnavfoTWv.eKqMHDtkTiIqTqqV1ArSeZejhhCu0o.",
  "nombre": "Profesor Demo 2",
  "rol": "docente",
  "activo": true
}
```

Modulo de gestion de alumnos con login por roles.
