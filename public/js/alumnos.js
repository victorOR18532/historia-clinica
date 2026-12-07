// ============================================================
//  public/js/alumnos.js — Lógica del frontend CRUD de Alumnos
//  Comunicación con el backend via fetch (REST API)
// ============================================================

// ── Estado global ────────────────────────────────────────────
const token   = localStorage.getItem('token');
const usuario = JSON.parse(localStorage.getItem('usuario') || 'null');
let   modoEdicion   = false;
let   alumnoActivoId = null;
let   modalEliminar  = null;

const PROGRAMAS = [
  'Ingeniería de Sistemas',
  'Ingeniería Industrial',
  'Ingeniería Electrónica',
  'Administración de Empresas',
  'Contaduría Pública'
];

// ── Al cargar la página ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  if (!token || !usuario) { window.location.href = '/login.html'; return; }

  document.getElementById('navNombre').textContent = usuario.nombre;
  document.getElementById('navRol').textContent    = usuario.rol.toUpperCase();

  modalEliminar = new bootstrap.Modal(document.getElementById('modalEliminar'));

  // Mostrar/ocultar botón "Nuevo" según rol
  const btnNuevo = document.getElementById('btnNuevo');
  if (usuario.rol === 'estudiante') {
    btnNuevo.style.display = 'none';
    // El estudiante solo ve SU información: no hay búsqueda ni lista de compañeros
    document.getElementById('inputBuscar').closest('.input-group').style.display = 'none';
    document.getElementById('tituloPagina').textContent = 'Mi información';
  }

  // Búsqueda en tiempo real
  document.getElementById('inputBuscar').addEventListener('input', (e) => {
    cargarAlumnos(e.target.value);
  });

  cargarAlumnos();
});

// ════════════════════════════════════════════════════════════
//  LISTAR ALUMNOS — GET /api/alumnos
// ════════════════════════════════════════════════════════════
async function cargarAlumnos(buscar = '') {
  const url = buscar ? `/api/alumnos?buscar=${encodeURIComponent(buscar)}` : '/api/alumnos';
  try {
    const resp = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await resp.json();

    document.getElementById('totalAlumnos').textContent = data.total || 0;
    renderizarLista(data.alumnos || []);

    // Estudiante: abrir directamente su propio registro
    if (usuario.rol === 'estudiante' && (data.alumnos || []).length === 1 && !alumnoActivoId) {
      seleccionarAlumno(data.alumnos[0]._id);
    }
  } catch (err) {
    mostrarAlerta('Error al conectar con el servidor.', 'danger');
  }
}

function renderizarLista(alumnos) {
  const cont = document.getElementById('listaAlumnos');
  if (!alumnos.length) {
    cont.innerHTML = `<div class="text-center py-4 text-muted">
      <i class="fas fa-search fa-2x mb-2 d-block"></i>No se encontraron alumnos.</div>`;
    return;
  }

  cont.innerHTML = alumnos.map(a => {
    const fotoSrc = a.genero === 'F' ? '/fotos/default_mujer.svg' : '/fotos/default_hombre.png';
    return `
    <div class="alumno-card ${alumnoActivoId === a._id ? 'activo' : ''}"
         onclick="seleccionarAlumno('${a._id}')" id="card-${a._id}">
      <img src="${fotoSrc}" alt="foto" class="alumno-foto">
      <div class="alumno-info">
        <strong>${a.apellido}, ${a.nombre}</strong>
        <span class="text-muted small d-block">${a.codigo} · Sem ${a.semestre}</span>
        <span class="small">${a.programa}</span>
      </div>
      <div class="alumno-badges">
        <span class="badge ${a.activo ? 'bg-success' : 'bg-secondary'} d-block mb-1">
          ${a.activo ? 'Activo' : 'Inactivo'}
        </span>
        <span class="badge bg-primary">${a.promedio?.toFixed(1)}</span>
      </div>
    </div>`;
  }).join('');
}

// ════════════════════════════════════════════════════════════
//  SELECCIONAR ALUMNO — cargar en formulario + visor JSON
// ════════════════════════════════════════════════════════════
async function seleccionarAlumno(id) {
  try {
    const resp  = await fetch(`/api/alumnos/${id}`, { headers: { 'Authorization': `Bearer ${token}` } });
    const data  = await resp.json();
    if (!data.ok) return;

    alumnoActivoId = id;
    modoEdicion    = false;

    // Resaltar en la lista
    document.querySelectorAll('.alumno-card').forEach(c => c.classList.remove('activo'));
    const card = document.getElementById(`card-${id}`);
    if (card) card.classList.add('activo');

    // Mostrar en formulario (modo vista)
    renderizarVistaAlumno(data.alumno);

    // ── Visor JSON en tiempo real ────────────────────────────
    actualizarVisorJson(data.alumno);

  } catch (err) {
    mostrarAlerta('Error al cargar el alumno.', 'danger');
  }
}

// ════════════════════════════════════════════════════════════
//  VISOR JSON — muestra el documento como lo ve MongoDB
// ════════════════════════════════════════════════════════════
function actualizarVisorJson(datos) {
  const visor = document.getElementById('visorJson');
  // Eliminar campos internos de Mongoose para mostrar el documento limpio
  const doc   = { ...datos };
  delete doc.__v;
  visor.textContent = JSON.stringify(doc, null, 2);
}

// Actualizar visor mientras el usuario escribe en el formulario
function actualizarVisorDesdeFormulario() {
  const campos = ['codigo','nombre','apellido','genero','edad','programa',
                  'semestre','promedio','activo','materias',
                  'direccion.ciudad','direccion.barrio','direccion.telefono'];
  const doc = { _id: alumnoActivoId || '(nuevo)' };

  campos.forEach(campo => {
    const el = document.getElementById(`f_${campo.replace('.','_')}`);
    if (!el) return;
    const val = el.type === 'checkbox' ? el.checked
              : el.type === 'number'   ? parseFloat(el.value) || 0
              : el.value;

    if (campo.startsWith('direccion.')) {
      if (!doc.direccion) doc.direccion = {};
      doc.direccion[campo.split('.')[1]] = val;
    } else if (campo === 'materias') {
      doc.materias = val.split(',').map(m => m.trim()).filter(Boolean);
    } else {
      doc[campo] = val;
    }
  });

  document.getElementById('visorJson').textContent = JSON.stringify(doc, null, 2);
}

// ════════════════════════════════════════════════════════════
//  RENDERIZAR VISTA DE ALUMNO (solo lectura)
// ════════════════════════════════════════════════════════════
function renderizarVistaAlumno(a) {
  const puedeEditar  = usuario.rol !== 'estudiante';
  const puedeEliminar = usuario.rol === 'administrativo';
  const fotoSrc = a.genero === 'F' ? '/fotos/default_mujer.svg' : '/fotos/default_hombre.png';

  document.getElementById('tituloFormulario').innerHTML =
    `<i class="fas fa-id-card me-2"></i>${a.nombre} ${a.apellido}`;

  document.getElementById('botonesAccion').innerHTML = `
    ${puedeEditar ? `<button class="btn btn-sm btn-warning" onclick="abrirFormularioEditar('${a._id}')">
      <i class="fas fa-edit me-1"></i>Editar</button>` : ''}
    ${puedeEliminar ? `<button class="btn btn-sm btn-danger" onclick="confirmarEliminar('${a._id}','${a.nombre} ${a.apellido}')">
      <i class="fas fa-trash me-1"></i>Eliminar</button>` : ''}
  `;

  document.getElementById('contenidoFormulario').innerHTML = `
    <div class="row g-3 align-items-start">
      <div class="col-auto text-center">
        <img src="${fotoSrc}" class="rounded-circle border" width="80" height="80" alt="foto">
        <div class="badge ${a.activo ? 'bg-success' : 'bg-secondary'} d-block mt-1">
          ${a.activo ? 'Activo' : 'Inactivo'}
        </div>
      </div>
      <div class="col">
        <div class="row g-2 small">
          <div class="col-6"><span class="text-muted">Código:</span><br><strong>${a.codigo}</strong></div>
          <div class="col-6"><span class="text-muted">Género:</span><br><strong>${a.genero === 'M' ? 'Masculino' : 'Femenino'}</strong></div>
          <div class="col-6"><span class="text-muted">Edad:</span><br><strong>${a.edad}</strong></div>
          <div class="col-6"><span class="text-muted">Semestre:</span><br><strong>${a.semestre}</strong></div>
          <div class="col-12"><span class="text-muted">Programa:</span><br><strong>${a.programa}</strong></div>
          <div class="col-6"><span class="text-muted">Promedio:</span><br>
            <strong class="${a.promedio >= 4 ? 'text-success' : a.promedio >= 3 ? 'text-warning' : 'text-danger'}">${a.promedio?.toFixed(2)}</strong>
          </div>
          <div class="col-6"><span class="text-muted">Ciudad:</span><br><strong>${a.direccion?.ciudad || '-'}</strong></div>
          <div class="col-12"><span class="text-muted">Materias:</span><br>
            ${(a.materias || []).map(m => `<span class="badge bg-light text-dark border me-1">${m}</span>`).join('') || '<em class="text-muted">Sin materias</em>'}
          </div>
        </div>
      </div>
    </div>`;
}

// ════════════════════════════════════════════════════════════
//  FORMULARIO: NUEVO ALUMNO
// ════════════════════════════════════════════════════════════
function abrirFormularioNuevo() {
  alumnoActivoId = null;
  modoEdicion = true;
  document.querySelectorAll('.alumno-card').forEach(c => c.classList.remove('activo'));
  renderizarFormulario(null);
  actualizarVisorJson({ _id: '(nuevo — se asignará al guardar)', codigo: '', nombre: '', apellido: '' });
}

// ════════════════════════════════════════════════════════════
//  FORMULARIO: EDITAR ALUMNO EXISTENTE
// ════════════════════════════════════════════════════════════
async function abrirFormularioEditar(id) {
  try {
    const resp = await fetch(`/api/alumnos/${id}`, { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await resp.json();
    if (!data.ok) return;
    alumnoActivoId = id;
    modoEdicion = true;
    renderizarFormulario(data.alumno);
    actualizarVisorJson(data.alumno);
  } catch (e) { mostrarAlerta('Error al cargar el alumno.', 'danger'); }
}

function renderizarFormulario(a) {
  const esNuevo = !a;
  document.getElementById('tituloFormulario').innerHTML =
    `<i class="fas fa-${esNuevo ? 'plus' : 'edit'} me-2"></i>${esNuevo ? 'Nuevo Alumno' : 'Editar: ' + a.nombre + ' ' + a.apellido}`;

  document.getElementById('botonesAccion').innerHTML = `
    <button class="btn btn-sm btn-success" onclick="guardarAlumno()">
      <i class="fas fa-save me-1"></i>Guardar</button>
    <button class="btn btn-sm btn-secondary" onclick="${a ? `seleccionarAlumno('${a._id}')` : 'limpiarFormulario()'}">
      <i class="fas fa-times me-1"></i>Cancelar</button>
  `;

  const opcionesProg = PROGRAMAS.map(p =>
    `<option value="${p}" ${a?.programa === p ? 'selected' : ''}>${p}</option>`
  ).join('');

  document.getElementById('contenidoFormulario').innerHTML = `
    <div class="row g-2">
      <div class="col-4">
        <label class="form-label small fw-semibold text-muted">Código *</label>
        <input id="f_codigo" class="form-control form-control-sm" value="${a?.codigo||''}" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-4">
        <label class="form-label small fw-semibold text-muted">Género *</label>
        <select id="f_genero" class="form-select form-select-sm" onchange="actualizarVisorDesdeFormulario()">
          <option value="M" ${a?.genero==='M'?'selected':''}>Masculino</option>
          <option value="F" ${a?.genero==='F'?'selected':''}>Femenino</option>
        </select>
      </div>
      <div class="col-4">
        <label class="form-label small fw-semibold text-muted">Edad</label>
        <input id="f_edad" type="number" class="form-control form-control-sm" value="${a?.edad||''}" min="15" max="60" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-6">
        <label class="form-label small fw-semibold text-muted">Nombre *</label>
        <input id="f_nombre" class="form-control form-control-sm" value="${a?.nombre||''}" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-6">
        <label class="form-label small fw-semibold text-muted">Apellido *</label>
        <input id="f_apellido" class="form-control form-control-sm" value="${a?.apellido||''}" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-8">
        <label class="form-label small fw-semibold text-muted">Programa *</label>
        <select id="f_programa" class="form-select form-select-sm" onchange="actualizarVisorDesdeFormulario()">${opcionesProg}</select>
      </div>
      <div class="col-2">
        <label class="form-label small fw-semibold text-muted">Sem.</label>
        <input id="f_semestre" type="number" class="form-control form-control-sm" value="${a?.semestre||1}" min="1" max="10" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-2">
        <label class="form-label small fw-semibold text-muted">Prom.</label>
        <input id="f_promedio" type="number" class="form-control form-control-sm" value="${a?.promedio||0}" min="0" max="5" step="0.1" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-4">
        <label class="form-label small fw-semibold text-muted">Ciudad</label>
        <input id="f_direccion_ciudad" class="form-control form-control-sm" value="${a?.direccion?.ciudad||'Cali'}" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-4">
        <label class="form-label small fw-semibold text-muted">Barrio</label>
        <input id="f_direccion_barrio" class="form-control form-control-sm" value="${a?.direccion?.barrio||''}" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-4">
        <label class="form-label small fw-semibold text-muted">Teléfono</label>
        <input id="f_direccion_telefono" class="form-control form-control-sm" value="${a?.direccion?.telefono||''}" oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-12">
        <label class="form-label small fw-semibold text-muted">
          Materias <span class="text-muted">(separadas por coma)</span>
        </label>
        <input id="f_materias" class="form-control form-control-sm"
               value="${(a?.materias||[]).join(', ')}"
               placeholder="Ej: Bases de Datos, Software III"
               oninput="actualizarVisorDesdeFormulario()">
      </div>
      <div class="col-12">
        <div class="form-check">
          <input class="form-check-input" type="checkbox" id="f_activo"
                 ${a?.activo !== false ? 'checked' : ''} onchange="actualizarVisorDesdeFormulario()">
          <label class="form-check-label small" for="f_activo">Alumno activo</label>
        </div>
      </div>
    </div>`;
}

// ════════════════════════════════════════════════════════════
//  GUARDAR (crear o actualizar)
// ════════════════════════════════════════════════════════════
async function guardarAlumno() {
  const payload = {
    codigo:   document.getElementById('f_codigo')?.value?.trim(),
    nombre:   document.getElementById('f_nombre')?.value?.trim(),
    apellido: document.getElementById('f_apellido')?.value?.trim(),
    genero:   document.getElementById('f_genero')?.value,
    edad:     parseInt(document.getElementById('f_edad')?.value) || undefined,
    programa: document.getElementById('f_programa')?.value,
    semestre: parseInt(document.getElementById('f_semestre')?.value) || 1,
    promedio: parseFloat(document.getElementById('f_promedio')?.value) || 0,
    activo:   document.getElementById('f_activo')?.checked,
    materias: (document.getElementById('f_materias')?.value || '').split(',').map(m => m.trim()).filter(Boolean),
    direccion: {
      ciudad:   document.getElementById('f_direccion_ciudad')?.value?.trim(),
      barrio:   document.getElementById('f_direccion_barrio')?.value?.trim(),
      telefono: document.getElementById('f_direccion_telefono')?.value?.trim(),
    }
  };

  const metodo = alumnoActivoId ? 'PUT' : 'POST';
  const url    = alumnoActivoId ? `/api/alumnos/${alumnoActivoId}` : '/api/alumnos';

  try {
    const resp = await fetch(url, {
      method:  metodo,
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload)
    });
    const data = await resp.json();

    if (data.ok) {
      mostrarAlerta(data.mensaje, 'success');
      actualizarVisorJson(data.alumno);
      await cargarAlumnos();
      alumnoActivoId = data.alumno._id;
      await seleccionarAlumno(alumnoActivoId);
    } else {
      mostrarAlerta(data.mensaje, 'danger');
    }
  } catch (err) {
    mostrarAlerta('Error al guardar.', 'danger');
  }
}

// ════════════════════════════════════════════════════════════
//  ELIMINAR
// ════════════════════════════════════════════════════════════
let idParaEliminar = null;

function confirmarEliminar(id, nombre) {
  idParaEliminar = id;
  document.getElementById('nombreEliminar').textContent = nombre;
  modalEliminar.show();

  document.getElementById('btnConfirmarEliminar').onclick = async () => {
    try {
      const resp = await fetch(`/api/alumnos/${idParaEliminar}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await resp.json();
      modalEliminar.hide();
      if (data.ok) {
        mostrarAlerta(data.mensaje, 'success');
        alumnoActivoId = null;
        limpiarFormulario();
        document.getElementById('visorJson').textContent = '// Alumno eliminado de MongoDB';
        cargarAlumnos();
      } else {
        mostrarAlerta(data.mensaje, 'danger');
      }
    } catch (e) { mostrarAlerta('Error al eliminar.', 'danger'); }
  };
}

// ════════════════════════════════════════════════════════════
//  UTILIDADES
// ════════════════════════════════════════════════════════════
function limpiarFormulario() {
  alumnoActivoId = null;
  modoEdicion = false;
  document.getElementById('tituloFormulario').innerHTML = '<i class="fas fa-edit me-2"></i>Seleccione un alumno';
  document.getElementById('botonesAccion').innerHTML = '';
  document.getElementById('contenidoFormulario').innerHTML = `
    <div class="text-center py-4 text-muted">
      <i class="fas fa-mouse-pointer fa-2x mb-2 d-block"></i>
      Haga clic en un alumno de la lista para ver su información.
    </div>`;
  document.getElementById('visorJson').textContent = '// Seleccione un alumno';
}

function mostrarAlerta(mensaje, tipo = 'info') {
  const a = document.getElementById('alertaFlotante');
  a.className = `alert-flotante alert alert-${tipo} shadow`;
  a.innerHTML = `<i class="fas fa-${tipo === 'success' ? 'check-circle' : 'exclamation-circle'} me-2"></i>${mensaje}`;
  a.classList.remove('d-none');
  setTimeout(() => a.classList.add('d-none'), 3500);
}
