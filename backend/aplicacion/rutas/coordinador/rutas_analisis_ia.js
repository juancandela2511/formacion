// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/rutas/coordinador/rutas_analisis_ia.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Expone el endpoint `POST /api/coordinador/analizar-documento-ia` protegido
//   por roles autorizados para analizar documentos subidos y generar resumen,
//   reglas clave, niveles progresivos y preguntas de práctica con IA.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `exigirRoles` desde: `../../middlewares/autenticacion_jwt.js`.
//   - Importa `analizarDocumentoConIa` desde: `../../servicios/ia/analizador_documento_ia.js`.
//   - Montado por: `../rutas_coordinador.js`.
// ==============================================================================

import { Router } from 'express'
import { exigirRoles } from '../../middlewares/autenticacion_jwt.js'
import { analizarDocumentoConIa } from '../../servicios/ia/analizador_documento_ia.js'

export const enrutadorAnalisisIa = Router()

/** Analiza un documento o texto con IA y devuelve niveles y preguntas sugeridas. */
enrutadorAnalisisIa.post(
  '/analizar-documento-ia',
  exigirRoles('formador', 'coordinador', 'supervisor'),
  async (req, res) => {
    try {
      const cuerpo = req.body || {}
      const resultado = await analizarDocumentoConIa({
        titulo: cuerpo.titulo || 'Documento de Formación',
        contenido_texto: cuerpo.contenido_texto || '',
        archivo_base64: cuerpo.archivo_base64 || '',
      })
      return res.json(resultado)
    } catch (error) {
      return res.status(400).json({ detail: error.message })
    }
  },
)

export default enrutadorAnalisisIa
