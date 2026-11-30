// ==============================================================================
// MAPA DEL ARCHIVO: subir_a_github.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Automatiza la creación de un nuevo proyecto/repositorio en GitHub y sube
//   todo el código de la carpeta `formacion` (Backend Node.js + Frontend Vue 3):
//   1. Inicializa Git (`git init`), configura la rama `main`, hace `git add .`
//      (respetando `.gitignore` para no subir `node_modules`) y crea el commit.
//   2. Si tienes instalado GitHub CLI (`gh`) con sesión iniciada, crea el nuevo
//      repositorio en tu cuenta de GitHub y hace `git push -u origin main`
//      automáticamente.
//   3. Si no tienes `gh`, puedes pasar la URL del nuevo repositorio creado en
//      GitHub (`node subir_a_github.js https://github.com/TU_USUARIO/TU_REPO.git`)
//      y lo conectará y subirá de inmediato.
// ==============================================================================

const { execSync } = require('child_process')

const USUARIO_GITHUB = 'juancandela2511'
const NOMBRE_REPO_DEFECTO = 'plataforma-formacion-ontime-ia'
const ARGUMENTO_ENTRADA =
  process.argv[2] || `https://github.com/${USUARIO_GITHUB}/${NOMBRE_REPO_DEFECTO}.git`
const ES_URL_REMOTA =
  ARGUMENTO_ENTRADA.startsWith('http://') ||
  ARGUMENTO_ENTRADA.startsWith('https://') ||
  ARGUMENTO_ENTRADA.startsWith('git@')

function ejecutar(comando, ignorarError = false) {
  try {
    console.log(`\n▶ Ejecutando: ${comando}`)
    execSync(comando, { stdio: 'inherit' })
    return true
  } catch (error) {
    if (!ignorarError) {
      console.error(`❌ Error al ejecutar: ${comando}`)
    }
    return false
  }
}

function comandoDisponible(comandoVerificacion) {
  try {
    execSync(comandoVerificacion, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

function subirProyectoAGitHub() {
  console.log('====================================================================')
  console.log('🚀 PREPARANDO Y SUBIENDO NUEVO PROYECTO A GITHUB')
  console.log('====================================================================')

  if (!comandoDisponible('git --version')) {
    console.error('❌ Git no está instalado o no está en el PATH de Windows.')
    process.exit(1)
  }

  // 1. Inicializar repositorio local y preparar commit
  ejecutar('git init')
  ejecutar('git branch -M main')
  ejecutar('git add .')
  ejecutar(
    'git commit -m "feat: Plataforma de Formacion 12 Dias, Evaluacion Eliminatoria, Chat IA y Senior Data Analytics"',
    true,
  )

  // 2. Si tiene GitHub CLI (gh) instalado y autenticado, crea el repo nuevo en juancandela2511 y lo sube
  if (comandoDisponible('gh auth status')) {
    console.log(
      `\n✨ Creando nuevo repositorio '${USUARIO_GITHUB}/${NOMBRE_REPO_DEFECTO}' en GitHub...`,
    )
    ejecutar('git remote remove origin', true)
    const creado = ejecutar(
      `gh repo create ${USUARIO_GITHUB}/${NOMBRE_REPO_DEFECTO} --public --source=. --remote=origin --push`,
    )
    if (creado) {
      console.log(
        `\n✅ ¡Nuevo proyecto creado y subido a: https://github.com/${USUARIO_GITHUB}/${NOMBRE_REPO_DEFECTO} !`,
      )
      return
    }
  }

  // 3. Conectar al remoto de juancandela2511 y hacer push
  if (ES_URL_REMOTA) {
    ejecutar('git remote remove origin', true)
    ejecutar(`git remote add origin ${ARGUMENTO_ENTRADA}`)
    const subido = ejecutar('git push -u origin main')
    if (subido) {
      console.log('\n✅ ¡Proyecto subido exitosamente a GitHub en:', ARGUMENTO_ENTRADA)
      return
    }
  }

  console.log('\n====================================================================')
  console.log('✅ REPOSITORIO GIT LOCAL LISTO Y CON COMMIT CREADO (Rama: main)')
  console.log('--------------------------------------------------------------------')
  console.log('Para terminar de subirlo a un nuevo proyecto en tu cuenta de GitHub:')
  console.log('  Opción A (Con GitHub CLI):')
  console.log('    1. gh auth login')
  console.log(`    2. gh repo create ${ARGUMENTO_ENTRADA} --public --source=. --remote=origin --push`)
  console.log('\n  Opción B (Con URL de repositorio nuevo creado en https://github.com/new):')
  console.log('    npm run github -- https://github.com/TU_USUARIO/NOMBRE_DEL_PROYECTO.git')
  console.log('====================================================================')
}

subirProyectoAGitHub()
