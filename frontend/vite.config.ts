// ==============================================================================
// MAPA DEL ARCHIVO: frontend/vite.config.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   1. Configura Vite + Vue 3.
//   2. Integra un **Inspector Visual de Código para Desarrollo (`pluginInspectorCodigoVue`)**
//      similar a `vite-plugin-vue-inspector` / Vue DevTools Inspector:
//      - Solo se activa en modo desarrollo (`npm run dev`).
//      - Inyecta automáticamente en cada etiqueta de tus archivos `.vue` la ruta
//        exacta y el número de línea (`data-v-inspector="ruta:linea:columna"`).
//      - Expone el endpoint `/__abrir-en-editor` que invoca a `code -g archivo:linea:col`
//        (VS Code / Cursor / Antigravity) para llevarte directamente a la línea
//        exacta de código al hacer clic en cualquier elemento de la pantalla.
// ==============================================================================

import { exec } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUERTO_SERVIDOR_VUE = 5173

const rutaThreeLocal = path.resolve(
  __dirname,
  'node_modules/three/build/three.module.js',
)
const rutaThreeRaiz = path.resolve(
  __dirname,
  '../node_modules/three/build/three.module.js',
)
const rutaThreeResuelta = fs.existsSync(rutaThreeLocal)
  ? rutaThreeLocal
  : rutaThreeRaiz

function pluginInspectorCodigoVue(): Plugin {
  return {
    name: 'vite-plugin-inspector-codigo-vue-dev',
    apply: 'serve',
    enforce: 'pre',
    transform(codigo, id) {
      if (!id.endsWith('.vue') || id.includes('node_modules')) return null
      const rutaNormalizada = id.replace(/\\/g, '/')

      const bloqueTemplate = codigo.match(/<template[^>]*>([\s\S]*?)<\/template>/)
      if (!bloqueTemplate) return null

      const inicioTemplate = codigo.indexOf(bloqueTemplate[0])
      const lineasAntes = codigo.slice(0, inicioTemplate).split('\n').length - 1
      const lineasTemplate = bloqueTemplate[0].split('\n')

      const etiquetasExcluidas = new Set([
        'template',
        'slot',
        'component',
        'transition',
        'transition-group',
        'keep-alive',
        'teleport',
        'suspense',
      ])

      const lineasTransformadas = lineasTemplate.map((textoLinea, idx) => {
        const numeroLinea = lineasAntes + idx + 1
        return textoLinea.replace(
          /<([a-zA-Z][a-zA-Z0-9_-]*)(?=[\s/>])/g,
          (coincidencia, nombreTag, desplazamiento) => {
            if (etiquetasExcluidas.has(nombreTag.toLowerCase())) {
              return coincidencia
            }
            const columna = desplazamiento + 1
            return `<${nombreTag} data-v-inspector="${rutaNormalizada}:${numeroLinea}:${columna}"`
          },
        )
      })

      const nuevoTemplate = lineasTransformadas.join('\n')
      return (
        codigo.slice(0, inicioTemplate) +
        nuevoTemplate +
        codigo.slice(inicioTemplate + bloqueTemplate[0].length)
      )
    },
    configureServer(servidor) {
      servidor.middlewares.use('/__abrir-en-editor', (req, res) => {
        const urlObj = new URL(req.url || '', 'http://localhost')
        const archivo = urlObj.searchParams.get('file') || ''
        if (!archivo) {
          res.statusCode = 400
          res.end(JSON.stringify({ ok: false, error: 'Falta parámetro file' }))
          return
        }

        // Intentamos abrir con el comando `code -g` (VS Code / Antigravity / Cursor)
        const comando = `code -g "${archivo}"`
        exec(comando, (err) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ok: !err,
              archivo,
              comando,
            }),
          )
        })
      })
    },
  }
}

const configuracionVite = defineConfig({
  plugins: [pluginInspectorCodigoVue(), vue()],
  resolve: {
    alias: {
      three: rutaThreeResuelta,
    },
  },
  server: {
    host: '0.0.0.0',
    port: PUERTO_SERVIDOR_VUE,
    fs: {
      allow: [path.resolve(__dirname, '..')],
    },
  },
})

export default configuracionVite
