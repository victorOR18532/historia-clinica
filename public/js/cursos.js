// ============================================================
//  public/js/cursos.js — Frontend CRUD de Cursos Complementarios
//  Cada curso llega del backend con sus estudiantes ya unidos (JOIN).
// ============================================================

const API_CURSOS  = '/api/cursos';
const API_ALUMNOS = '/api/alumnos';
const token   = localStorage.getItem('token');
const usuario = JSON.parse(localStorage.getItem('usuario') || 'null');
let cursosCache = [];

// Evita que texto con símbolos HTML rompa la pantalla
const esc = (t) => String(t ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function headersAuth() {
  const h = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

const puedeGestionar = () => usuario && usuario.rol !== 'estudiante';
const puedeEliminar  = () => usuario && usuario.rol === 'administrativo';

document.addEventListener('DOMContentLoaded', () => {
  if (!token || !usuario) { window.location.href = '/login.html'; return; }

  document.getElementById('navNombre').textContent = usuario.nombre;
  document.getElementById('navRol').textContent    = usuario.rol.toUpperCase();

  if (puedeGestionar()) {
    cargarEstudiantes();
    document.getElementById('formCurso').addEventListener('submit', guardarCurso);
    document.getElementById('btnCancelar').addEventListener('click', limpiarFormulario);
  } else {
    // El estudiante solo consulta sus cursos: sin formulario ni acciones
    document.getElementById('panelFormulario').style.display = 'none';
    document.getElementById('thAcciones').style.display = 'none';
    document.getElementById('tituloPagina').textContent = 'Mis cursos complementarios';
  }

  cargarCursos();
});

// ── Estudiantes para el selector (solo docente/administrativo) ──
async function cargarEstudiantes() {
  try {
    const res  = await fetch(API_ALUMNOS, { headers: headersAuth() });
    const data = await res.json();
    const alumnos = data.alumnos || [];
    document.getElementById('estudiantesSelect').innerHTML = alumnos
      .map(a => `<option value="${a._id}">${esc(a.apellido)}, ${esc(a.nombre)} (${esc(a.codigo)})</option>`)
      .join('');
  } catch (e) {
    mostrarAlerta('No se pudo cargar la lista de estudiantes.', 'danger');
  }
}

// ── Listar cursos ───────────────────────────────────────────
async function cargarCursos() {
  try {
    const res  = await fetch(API_CURSOS, { headers: headersAuth() });
    const data = await res.json();
    if (!data.ok) { mostrarAlerta(data.mensaje || 'Error al cargar cursos.', 'danger'); return; }

    cursosCache = data.cursos || [];
    document.getElementById('totalCursos').textContent = cursosCache.length;
    const columnas = puedeGestionar() ? 5 : 4;
    const tbody = document.getElementById('tablaCursos');

    if (!cursosCache.length) {
      tbody.innerHTML = `<tr><td colspan="${columnas}" class="text-center text-muted py-4">
        No hay cursos para mostrar.</td></tr>`;
      return;
    }

    tbody.innerHTML = cursosCache.map(c => {
      const lista = c.estudiantes.length
        ? c.estudiantes.map(e => `<span class="badge bg-light text-dark border me-1 mb-1">
            ${esc(e.nombre)} ${esc(e.apellido)}</span>`).join('')
        : '<em class="text-muted">Sin estudiantes</em>';

      const acciones = puedeGestionar() ? `
        <td class="text-nowrap">
          <button type="button" class="btn btn-sm btn-warning" onclick="editarCurso('${c._id}')">
            <i class="fas fa-edit"></i></button>
          ${puedeEliminar() ? `<button type="button" class="btn btn-sm btn-danger"
            onclick="eliminarCurso('${c._id}')"><i class="fas fa-trash"></i></button>` : ''}
        </td>` : '';

      return `
        <tr>
          <td><strong>${esc(c.codigo)}</strong></td>
          <td>${esc(c.nombre)}</td>
          <td>${c.totalInscritos ?? c.estudiantes.length} / ${esc(c.cupoMaximo)}</td>
          <td>${lista}</td>
          ${acciones}
        </tr>`;
    }).join('');
  } catch (e) {
    mostrarAlerta('Error al conectar con el servidor.', 'danger');
  }
}

// ── Crear o actualizar ──────────────────────────────────────
async function guardarCurso(e) {
  e.preventDefault();
  const id = document.getElementById('cursoId').value;
  const estudiantes = Array.from(document.getElementById('estudiantesSelect').selectedOptions)
    .map(o => o.value);

  const payload = {
    nombre:     document.getElementById('nombre').value.trim(),
    codigo:     document.getElementById('codigo').value.trim(),
    cupoMaximo: Number(document.getElementById('cupoMaximo').value),
    estudiantes
  };

  try {
    const res  = await fetch(id ? `${API_CURSOS}/${id}` : API_CURSOS, {
      method: id ? 'PUT' : 'POST',
      headers: headersAuth(),
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (data.ok) {
      mostrarAlerta(data.mensaje, 'success');
      limpiarFormulario();
      cargarCursos();
    } else {
      mostrarAlerta(data.mensaje || 'No se pudo guardar el curso.', 'danger');
    }
  } catch (err) {
    mostrarAlerta('Error al guardar el curso.', 'danger');
  }
}

// ── Cargar un curso en el formulario ────────────────────────
function editarCurso(id) {
  const curso = cursosCache.find(c => c._id === id);
  if (!curso) return;

  document.getElementById('cursoId').value    = curso._id;
  document.getElementById('nombre').value     = curso.nombre || '';
  document.getElementById('codigo').value     = curso.codigo || '';
  document.getElementById('cupoMaximo').value = curso.cupoMaximo || 30;
  document.getElementById('tituloFormulario').textContent = `Editar: ${curso.nombre}`;

  const ids = new Set(curso.estudiantes.map(e => e._id));
  Array.from(document.getElementById('estudiantesSelect').options).forEach(opt => {
    opt.selected = ids.has(opt.value);
  });
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Eliminar ────────────────────────────────────────────────
async function eliminarCurso(id) {
  const curso = cursosCache.find(c => c._id === id);
  if (!confirm(`¿Eliminar el curso "${curso ? curso.nombre : ''}"? Esta acción no se puede deshacer.`)) return;

  try {
    const res  = await fetch(`${API_CURSOS}/${id}`, { method: 'DELETE', headers: headersAuth() });
    const data = await res.json();
    mostrarAlerta(data.mensaje, data.ok ? 'success' : 'danger');
    if (data.ok) cargarCursos();
  } catch (e) {
    mostrarAlerta('Error al eliminar el curso.', 'danger');
  }
}

function limpiarFormulario() {
  document.getElementById('formCurso').reset();
  document.getElementById('cursoId').value = '';
  document.getElementById('tituloFormulario').textContent = 'Nuevo curso';
}

function mostrarAlerta(mensaje, tipo = 'info') {
  const a = document.getElementById('alertaFlotante');
  a.className = `alert-flotante alert alert-${tipo} shadow`;
  a.innerHTML = `<i class="fas fa-${tipo === 'success' ? 'check-circle' : 'exclamation-circle'} me-2"></i>${esc(mensaje)}`;
  a.classList.remove('d-none');
  setTimeout(() => a.classList.add('d-none'), 3500);
}
