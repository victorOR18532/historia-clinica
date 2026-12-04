# Cómo ejecutar el proyecto desde PowerShell

Guía rápida para poner en marcha **ProyetoMongoDB** y abrirlo en el navegador.

> **Supuesto:** Node.js, MongoDB Server y las dependencias del proyecto (`npm install`) ya están instalados.
> Si falta algo, consulte el documento *Laboratorio_App_MongoDB_UNIAJC.docx* (sección 2).

---

## 1. Verificar que MongoDB está corriendo

```powershell
Get-Service MongoDB
```

En la columna `Status` debe aparecer **Running**. Si aparece **Stopped**, abra PowerShell **como Administrador** y ejecute:

```powershell
Start-Service MongoDB
```

## 2. Entrar a la carpeta del proyecto

La carpeta correcta es la que contiene `package.json`. Si la ruta tiene espacios, debe ir **entre comillas**:

```powershell
cd "C:\ruta\donde\esta\ProyetoMongoDB"

# Verificar: debe aparecer package.json
dir
```

## 3. Cargar los datos de prueba (solo la primera vez)

Este paso solo hace falta si la base de datos `unicamacho` está vacía:

```powershell
node seed.js             # carga los 20 alumnos de prueba
node seed-usuarios.js    # crea los usuarios estudiante1, docente1 y admin1
```

> ⚠️ `seed.js` **borra** todos los alumnos existentes antes de cargar los de prueba. No lo ejecute si quiere conservar los cambios hechos.

## 4. Iniciar el servidor

```powershell
npm start
```

Resultado esperado:

```
🚀 Servidor ProyetoMongoDB corriendo
   URL: http://localhost:3000

✅ Conectado a MongoDB
   Base de datos: unicamacho
```

**No cierre esta ventana**: si la cierra, el servidor se detiene.

> Para desarrollo puede usar `npm run dev`, que reinicia el servidor cada vez que se guarda un archivo.

## 5. Abrir la aplicación en el navegador

Escriba en el navegador **http://localhost:3000**, o ejecute desde **otra** ventana de PowerShell:

```powershell
Start-Process "http://localhost:3000"
```

## 6. Iniciar sesión

Seleccione en el login el **mismo rol** del usuario:

| Usuario       | Contraseña | Rol            | Puede hacer                 |
|---------------|------------|----------------|-----------------------------|
| `estudiante1` | `demo1234` | estudiante     | Ver alumnos                 |
| `docente1`    | `demo1234` | docente        | Ver, crear y editar         |
| `admin1`      | `demo1234` | administrativo | Ver, crear, editar y eliminar |

> El botón **Editar** aparece solo después de hacer clic en un alumno de la lista.

## 7. Detener el servidor

En la ventana donde corre `npm start`, presione **Ctrl + C**.

---

## Resumen (uso diario)

```powershell
Get-Service MongoDB                          # 1. MongoDB en "Running"
cd "C:\ruta\donde\esta\ProyetoMongoDB"       # 2. carpeta del proyecto
npm start                                    # 3. iniciar servidor
Start-Process "http://localhost:3000"        # 4. abrir (desde otra ventana)
```

## Problemas frecuentes

| Error / síntoma | Solución |
|---|---|
| `npm` o `node` no se reconoce como comando | Cierre y vuelva a abrir PowerShell; si continúa, reinstale Node.js. |
| `npm ERR! enoent ... package.json` | No está en la carpeta del proyecto. Use `cd` hasta la carpeta que contiene `package.json`. |
| `❌ Error conectando a MongoDB` / `ECONNREFUSED 27017` | MongoDB está detenido: `Start-Service MongoDB` (como Administrador). |
| `EADDRINUSE: address already in use :::3000` | Ya hay otro servidor corriendo. Ciérrelo con **Ctrl + C** o libere el puerto: `Stop-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess -Force` |
| "Usuario no encontrado" | Ejecute `node seed-usuarios.js`. |
| "El usuario no tiene el rol..." | En el login, seleccione el mismo rol que tiene el usuario. |
| La lista de alumnos aparece vacía | El servidor se reinició y la sesión expiró: cierre sesión e ingrese de nuevo. Si continúa, ejecute `node seed.js`. |
| No aparecen los botones Nuevo / Editar | Ingresó con el rol estudiante. Use `docente1` o `admin1`. |
