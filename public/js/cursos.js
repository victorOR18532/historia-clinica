// public/js/cursos.js
const API_CURSOS = '/api/cursos';
const API_ALUMNOS = '/api/alumnos';
const token = localStorage.getItem('token');

function headersAuth() {
  const h = { 'Content-Type': 'application/json' };
  if (token) h['Authorization'] = `Bearer ${token}`;
  return h;
}

document.addEventListener('DOMContentLoaded', () => {
  if (!token) {
    window.location.href = '/login.html';
    return;
  }
  cargarEstudiantes();
  cargarCursos();
  document.getElementById('formCurso').addEventListener('submit', guardarCurso);
  document.getElementById('btnCancelar').addEventListener('click', limpiarFormulario);
});

async function cargarEstudiantes() {
  const res = await fetch(API_ALUMNOS, { headers: headersAuth() });
  const data = await res.json();
  const alumnos = Array.isArray(data) ? data : (data.alumnos || []);
  const select = document.getElementById('estudiantesSelect');
  select.innerHTML = alumnos
    .map(a => `<option value="${a._id}">${a.nombre || ''} ${a.apellido || ''} (${a.codigo || a._id})</option>`)
    .join('');
}

async function cargarCursos() {
  const res = await fetch(API_CURSOS, { headers: headersAuth() });
  const data = await res.json();
  const cursos = Array.isArray(data) ? data : (data.cursos || []);
  const tbody = document.getElementById('tablaCursos');

  tbody.innerHTML = cursos.map(c => {
    const lista = Array.isArray(c.estudiantes) && c.estudiantes.length > 0
      ? c.estudiantes.map(e => `${e.nombre || ''} ${e.apellido || ''}`.trim() || e._id).join(', ')
      : 'Sin estudiantes';

    return `
      <tr>
        <td>${c.codigo}</td>
        <td>${c.nombre}</td>
        <td>${c.cupoMaximo}</td>
        <td>${lista}</td>
        <td>
          <button type="button" onclick='editarCurso(${JSON.stringify(c)})'>Editar</button>
          <button type="button" onclick="eliminarCurso('${c._id}')">Eliminar</button>
        </td>
      </tr>
    `;
  }).join('');
}

async function guardarCurso(e) {
  e.preventDefault();
  const id = document.getElementById('cursoId').value;
  const select = document.getElementById('estudiantesSelect');
  const estudiantes = Array.from(select.selectedOptions).map(o => o.value);

  const payload = {
    nombre: document.getElementById('nombre').value.trim(),
    codigo: document.getElementById('codigo').value.trim(),
    cupoMaximo: Number(document.getElementById('cupoMaximo').value),
    estudiantes
  };

  const res = await fetch(id ? `${API_CURSOS}/${id}` : API_CURSOS, {
    method: id ? 'PUT' : 'POST',
    headers: headersAuth(),
    body: JSON.stringify(payload)
  });

  if (res.ok) {
    limpiarFormulario();
    cargarCursos();
  }
}

function editarCurso(curso) {
  document.getElementById('cursoId').value = curso._id;
  document.getElementById('nombre').value = curso.nombre || '';
  document.getElementById('codigo').value = curso.codigo || '';
  document.getElementById('cupoMaximo').value = curso.cupoMaximo || 30;

  const ids = new Set((curso.estudiantes || []).map(e => typeof e === 'string' ? e : e._id));
  Array.from(document.getElementById('estudiantesSelect').options).forEach(opt => {
    opt.selected = ids.has(opt.value);
  });
}

async function eliminarCurso(id) {
  const res = await fetch(`${API_CURSOS}/${id}`, {
    method: 'DELETE',
    headers: headersAuth()
  });
  if (res.ok) cargarCursos();
}

function limpiarFormulario() {
  document.getElementById('formCurso').reset();
  document.getElementById('cursoId').value = '';
}