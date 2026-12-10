// ==============================================================================
// MAPA DEL ARCHIVO: frontend/vite.config.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Configura Vite + Vue 3 e integra el inspector de desarrollo local
//   (`pluginInspectorCodigoVue`), restringiendo el endpoint `/__abrir-en-editor`
//   exclusivamente a peticiones loopback (`127.0.0.1` / `::1`) y rutas válidas
//   dentro del repositorio mediante `execFile` (previene inyección de comandos).
// ==============================================================================

import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RAIZ_REPOSITORIO = path.resolve(__dirname, '..')
const PUERTO_SERVIDOR_VUE = 5173
const EN_DOCKER = fs.existsSync('/.dockerenv')
const URL_BACKEND_PROXY =
  process.env.VITE_PROXY_BACKEND ||
  (EN_DOCKER
    ? 'http://backend:8000'
    : process.env.VITE_URL_API && process.env.VITE_URL_API !== 'MISMO_ORIGEN'
      ? process.env.VITE_URL_API
      : 'http://localhost:8000')

const rutaThreeLocal = path.resolve(__dirname, 'node_modules/three/build/three.module.js')
const rutaThreeRaiz = path.resolve(RAIZ_REPOSITORIO, 'node_modules/three/build/three.module.js')
const rutaThreeResuelta = fs.existsSync(rutaThreeLocal) ? rutaThreeLocal : rutaThreeRaiz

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
      const excluidas = new Set(['template', 'slot', 'component', 'transition', 'transition-group', 'keep-alive', 'teleport', 'suspense'])

      const nuevoTemplate = bloqueTemplate[0]
        .split('\n')
        .map((textoLinea, idx) =>
          textoLinea.replace(/<([a-zA-Z][a-zA-Z0-9_-]*)(?=[\s/>])/g, (match, tag, col) =>
            excluidas.has(tag.toLowerCase())
              ? match
              : `<${tag} data-v-inspector="${rutaNormalizada}:${lineasAntes + idx + 1}:${col + 1}"`,
          ),
        )
        .join('\n')

      return `${codigo.slice(0, inicioTemplate)}${nuevoTemplate}${codigo.slice(inicioTemplate + bloqueTemplate[0].length)}`
    },
    configureServer(servidor) {
      servidor.middlewares.use('/__abrir-en-editor', (req, res) => {
        const ip = String(req.socket?.remoteAddress || '')
        const esLocal = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1'
        if (!esLocal) {
          res.statusCode = 403
          res.end(JSON.stringify({ ok: false, error: 'Solo permitido desde localhost.' }))
          return
        }

        const urlObj = new URL(req.url || '', 'http://localhost')
        const archivoRaw = urlObj.searchParams.get('file') || ''
        if (!archivoRaw || /[\r\n;&|`$<>]/.test(archivoRaw)) {
          res.statusCode = 400
          res.end(JSON.stringify({ ok: false, error: 'Parámetro file inválido.' }))
          return
        }

        const rutaSoloArchivo = archivoRaw.replace(/:\d+(:\d+)?$/, '')
        const resuelta = path.resolve(RAIZ_REPOSITORIO, rutaSoloArchivo)
        if (!resuelta.startsWith(RAIZ_REPOSITORIO)) {
          res.statusCode = 403
          res.end(JSON.stringify({ ok: false, error: 'Ruta fuera del repositorio.' }))
          return
        }

        execFile('code', ['-g', archivoRaw], { shell: process.platform === 'win32' }, (err) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: !err, archivo: archivoRaw }))
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [pluginInspectorCodigoVue(), vue()],
  resolve: { alias: { three: rutaThreeResuelta } },
  server: {
    host: '0.0.0.0',
    port: PUERTO_SERVIDOR_VUE,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        target: URL_BACKEND_PROXY,
        changeOrigin: true,
      },
    },
    fs: { allow: [RAIZ_REPOSITORIO] },
  },
  preview: {
    host: '0.0.0.0',
    port: PUERTO_SERVIDOR_VUE,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        target: URL_BACKEND_PROXY,
        changeOrigin: true,
      },
    },
  },
})
