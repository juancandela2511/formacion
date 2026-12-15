// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/generador_app_pc.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Ensambla el instalador descargable `Contigo_Notificaciones_PC.cmd` (texto
//   plano sin Base64 ni VBScript) que extrae y ejecuta el servicio nativo
//   Windows WinForms (`Contigo_Notificaciones_PC.ps1`) con `TopMost = $true`
//   real y autoarranque silencioso en `HKCU\...\Run`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `ajustes` desde: `../configuracion/ajustes.js`.
//   - Importa bloques WinForms desde: `./app_pc/ps_winforms_*.js`.
//   - Expuesto en: `GET /api/coordinador/descargar-app-pc`.
// ==============================================================================

import { ajustes } from '../configuracion/ajustes.js'
import { generarBloqueWinFormsAlerta } from './app_pc/ps_winforms_alerta.js'
import { generarBloqueWinFormsLogin } from './app_pc/ps_winforms_login.js'
import { generarBloqueWinFormsNucleo } from './app_pc/ps_winforms_nucleo.js'

/**
 * Sanitiza la URL base del servidor para incrustarla de forma segura.
 */
function sanitizarUrlBaseServidor(urlCruda) {
  const respaldo = `http://localhost:${ajustes.PUERTO_BACKEND}`
  try {
    const parsed = new URL(String(urlCruda || respaldo).trim())
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return respaldo
    return parsed.origin
  } catch {
    return respaldo
  }
}

/**
 * Genera el contenido completo de `Contigo_Notificaciones_PC.cmd`, que instala
 * localmente el servicio nativo Windows WinForms sin depender de `.vbs` ni `.hta`.
 */
export function generarAppPcCmd(urlServidorBase) {
  const urlLimpia = sanitizarUrlBaseServidor(urlServidorBase)
  const versionAppPc = ajustes.VERSION_APP_PC_ACTUAL || '1.0.0'
  const scriptPs = [
    generarBloqueWinFormsNucleo(urlLimpia, versionAppPc),
    generarBloqueWinFormsLogin(),
    generarBloqueWinFormsAlerta(),
  ].join('\r\n')

  const cabeceraCmd = [
    '@echo off',
    'chcp 65001 >nul',
    'title Contigo Notificaciones PC v' + versionAppPc,
    'echo Iniciando Contigo Notificaciones PC v' + versionAppPc + '...',
    'set "APPDIR=%LOCALAPPDATA%\\ContigoNotificaciones"',
    'if not exist "%APPDIR%" mkdir "%APPDIR%"',
    'set "PSFILE=%APPDIR%\\Contigo_Notificaciones_PC.ps1"',
    `> "%APPDIR%\\servidor.txt" echo ${urlLimpia}`,
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$raw=Get-Content -LiteralPath \'%~f0\' -Raw -Encoding UTF8; $m=\'###PS_START###\'; $i=$raw.IndexOf($m); if($i -lt 0){exit 1}; $ps=$raw.Substring($i+$m.Length).TrimStart(); [IO.File]::WriteAllText(\'%PSFILE%\',$ps,[Text.UTF8Encoding]::new($true))"',
    'if errorlevel 1 (',
    '  echo.',
    '  echo [ERROR] Windows bloqueo la ejecucion de PowerShell. Haz clic derecho ^> Propiedades ^> Desbloquear y vuelve a abrir.',
    '  pause',
    '  exit /b 1',
    ')',
    'reg add "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run" /v "ContigoNotificaciones" /t REG_SZ /d "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -STA -File \\"%PSFILE%\\"" /f >nul 2>&1',
    'start "" powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -STA -File "%PSFILE%"',
    'exit /b 0',
    '###PS_START###',
  ].join('\r\n')

  return `${cabeceraCmd}\r\n${scriptPs}\r\n`
}

// Aliases de compatibilidad hacia atrás
export const generarAppPcVbs = generarAppPcCmd
export const generarAppPcHta = generarAppPcCmd

export default { generarAppPcCmd, generarAppPcVbs, generarAppPcHta }
