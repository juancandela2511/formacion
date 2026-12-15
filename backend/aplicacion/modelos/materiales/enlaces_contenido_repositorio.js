// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/modelos/materiales/enlaces_contenido_repositorio.js
// ------------------------------------------------------------------------------
// Persistencia simple en PostgreSQL 16 y memoria local para tarjetas de enlaces
// (título, descripción, título del botón y URL).
// ==============================================================================

import { ejecutarConsulta, estadoConexionBd } from '../../configuracion/base_datos.js'
import { siguienteIdMemoria } from '../usuarios/criptografia_clave.js'

function mapearEnlace(f) {
  return {
    id: Number(f.id),
    titulo: String(f.titulo || ''),
    descripcion: String(f.descripcion || ''),
    texto_boton: String(f.texto_boton || 'Abrir enlace'),
    url_destino: String(f.url_destino || ''),
    creado_por: String(f.creado_por || 'Formador'),
    fecha_creacion: f.fecha_creacion,
  }
}

export async function listarEnlacesContenido() {
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta('SELECT * FROM enlaces_contenido ORDER BY id DESC')
    return res.rows.map(mapearEnlace)
  }
  const lista = estadoConexionBd.memoria.enlaces_contenido || []
  return [...lista].sort((a, b) => Number(b.id) - Number(a.id))
}

export async function insertarEnlaceContenido(datos) {
  const titulo = String(datos.titulo || '').trim()
  const descripcion = String(datos.descripcion || '').trim()
  const textoBoton = String(datos.texto_boton || 'Abrir enlace').trim() || 'Abrir enlace'
  const urlDestino = String(datos.url_destino || '').trim()
  const creadoPor = String(datos.creado_por || 'Formador').trim() || 'Formador'

  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      `INSERT INTO enlaces_contenido (titulo, descripcion, texto_boton, url_destino, creado_por)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [titulo, descripcion, textoBoton, urlDestino, creadoPor],
    )
    return mapearEnlace(res.rows[0])
  }

  if (!Array.isArray(estadoConexionBd.memoria.enlaces_contenido)) {
    estadoConexionBd.memoria.enlaces_contenido = []
  }
  const nuevo = {
    id: siguienteIdMemoria(estadoConexionBd.memoria.enlaces_contenido),
    titulo,
    descripcion,
    texto_boton: textoBoton,
    url_destino: urlDestino,
    creado_por: creadoPor,
    fecha_creacion: new Date().toISOString(),
  }
  estadoConexionBd.memoria.enlaces_contenido.push(nuevo)
  return nuevo
}

export async function eliminarEnlaceContenidoPorId(id) {
  const idNum = Number(id)
  if (!idNum) return false
  if (estadoConexionBd.usandoPostgres) {
    const res = await ejecutarConsulta(
      'DELETE FROM enlaces_contenido WHERE id = $1 RETURNING id',
      [idNum],
    )
    return res.rowCount > 0
  }
  const lista = estadoConexionBd.memoria.enlaces_contenido || []
  const idx = lista.findIndex((e) => Number(e.id) === idNum)
  if (idx === -1) return false
  lista.splice(idx, 1)
  return true
}
