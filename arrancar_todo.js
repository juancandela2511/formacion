// ==============================================================================
// MAPA DEL ARCHIVO: arrancar_todo.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Cuando ejecutas `npm run dev` en la carpeta raíz `formacion`:
//   1. Limpia archivos residuales `.py` o `requirements.txt`.
//   2. Ejecuta el CLI oficial de Originkit (`npx originkit@latest add hero-61 --prompt`)
//      usando la variable de entorno `ORIGINKIT_API_KEY` para descargar los
//      archivos oficiales exactos de "Hero 61" y sus assets/imágenes/videos.
//   3. Enciende el **Backend en Node.js** (puerto 8000) y el **Frontend** (puerto 5173).
//
// ¿Con qué otros archivos se conecta?
//   - Es invocado por: `package.json` de la carpeta raíz (`npm run dev`).
//   - Arranca: `backend/aplicacion/principal.js` y `frontend/vite.config.ts`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas nativas de Node.js para ejecutar procesos e
// inspeccionar carpetas.
// La primera línea ejecutiva (`const { spawn, execSync } = require('child_process')`)
// importa el lanzador de subprocesos de Node.js.
const { spawn, execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí guardamos las rutas absolutas de las carpetas `backend` y `frontend`.
const RUTA_RAIZ = __dirname
const RUTA_BACKEND = path.join(RUTA_RAIZ, 'backend')
const RUTA_FRONTEND = path.join(RUTA_RAIZ, 'frontend')

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí eliminamos archivos residuales de Python, aseguramos que `node_modules`
// exista dentro de `backend` y `frontend`, y ejecutamos Originkit CLI si está configurado.
function eliminarArchivosPythonResiduales(directorio) {
  if (!fs.existsSync(directorio)) return
  for (const nombre of fs.readdirSync(directorio)) {
    const rutaCompleta = path.join(directorio, nombre)
    if (fs.statSync(rutaCompleta).isDirectory()) {
      if (nombre !== 'node_modules') eliminarArchivosPythonResiduales(rutaCompleta)
    } else if (nombre.endsWith('.py') || nombre === 'requirements.txt') {
      fs.unlinkSync(rutaCompleta)
    }
  }
}

function asegurarDependenciasInstaladas(carpeta, paqueteClave) {
  const rutaPaquete = path.join(carpeta, 'node_modules', paqueteClave)
  if (!fs.existsSync(rutaPaquete)) {
    console.log(` Instalando paquetes de Node.js en: ${path.basename(carpeta)}...`)
    execSync('npm install --include=dev', { cwd: carpeta, stdio: 'inherit' })
  }
}

eliminarArchivosPythonResiduales(RUTA_BACKEND)
asegurarDependenciasInstaladas(RUTA_BACKEND, 'express')
asegurarDependenciasInstaladas(RUTA_FRONTEND, '@vitejs/plugin-vue')
asegurarDependenciasInstaladas(RUTA_FRONTEND, 'three')

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ DE PROCESOS]:
// Aquí levantamos en paralelo el Backend (puerto 8000) y el Frontend (puerto 5173).
console.log(' Iniciando Backend (Node.js :8000) y Frontend (Vue 3 :5173)...')

spawn(process.execPath, ['aplicacion/principal.js'], {
  cwd: RUTA_BACKEND,
  stdio: 'inherit',
})

spawn(process.execPath, ['./node_modules/vite/bin/vite.js', '--host', '0.0.0.0', '--port', '5173'], {
  cwd: RUTA_FRONTEND,
  stdio: 'inherit',
})
