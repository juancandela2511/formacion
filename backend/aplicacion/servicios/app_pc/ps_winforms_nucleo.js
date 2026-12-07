// ==============================================================================
// MAPA DEL ARCHIVO: backend/aplicacion/servicios/app_pc/ps_winforms_nucleo.js
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Genera la Parte 1 del cliente nativo Windows (PowerShell + .NET WinForms):
//   instancia única mediante Mutex, persistencia local de sesión/servidor,
//   cliente HTTP REST con normalización de localhost y paleta corporativa.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `backend/aplicacion/servicios/generador_app_pc.js`.
// ==============================================================================

/**
 * Construye el núcleo PowerShell WinForms (Mutex, configuración local y HTTP).
 */
export function generarBloqueWinFormsNucleo(urlServidorLimpia, versionAppPc = '1.0.0') {
  const srv = String(urlServidorLimpia || 'http://127.0.0.1:8000').replace(/'/g, "''")
  const ver = String(versionAppPc || '1.0.0').replace(/'/g, "''")

  return `
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()

# Cerrar cualquier instancia previa antes de iniciar la nueva
try {
  Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='mshta.exe' OR Name='wscript.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -match 'Contigo_Notificaciones_PC|guardian_notificaciones\.vbs' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 250
} catch {}

# Garantizar instancia única en segundo plano
$script:mutexCreado = $false
$script:mutexApp = New-Object System.Threading.Mutex($true, 'Local\\ContigoNotificacionesPC_WinForms_v1', [ref]$script:mutexCreado)
if (-not $script:mutexCreado) { exit 0 }

$script:APP_VERSION = '${ver}'
$script:SERVER_DEFAULT = '${srv}'
$script:AppDir = Join-Path $env:LOCALAPPDATA 'ContigoNotificaciones'
if (-not (Test-Path $script:AppDir)) { New-Item -ItemType Directory -Path $script:AppDir -Force | Out-Null }
$script:SessionPath = Join-Path $script:AppDir 'sesion.json'
$script:ServerPath = Join-Path $script:AppDir 'servidor.txt'

$script:ServerUrl = $script:SERVER_DEFAULT
$script:SesionActual = $null
$script:TokenActual = ''
$script:ColaNotif = @()
$script:NotifActiva = $null
$script:VentanaNotif = $null
$script:VentanaUpdate = $null
$script:BloqueadoCierre = $false

function Normalizar-UrlServidor([string]$u) {
  $limpia = ([string]$u).Trim().TrimEnd('/')
  if ([string]::IsNullOrWhiteSpace($limpia)) { $limpia = $script:SERVER_DEFAULT }
  return ($limpia -replace '^http://localhost:', 'http://127.0.0.1:')
}

function Cargar-ConfiguracionLocal {
  if (Test-Path $script:ServerPath) {
    try {
      $txt = (Get-Content -Path $script:ServerPath -Raw -Encoding UTF8).Trim()
      if ($txt -match '^https?://') { $script:ServerUrl = Normalizar-UrlServidor $txt }
    } catch {}
  } else {
    Set-Content -Path $script:ServerPath -Value $script:ServerUrl -Encoding UTF8
  }
  if (Test-Path $script:SessionPath) {
    try {
      $raw = Get-Content -Path $script:SessionPath -Raw -Encoding UTF8
      $obj = $raw | ConvertFrom-Json
      if ($obj.usuario -and $obj.usuario.id) {
        $script:SesionActual = $obj.usuario
        $script:TokenActual = [string]$obj.token
      } elseif ($obj.id -and $obj.identificador_acceso) {
        $script:SesionActual = $obj
      }
    } catch {}
  }
}

function Guardar-SesionLocal($usuario, [string]$token) {
  $script:SesionActual = $usuario
  $script:TokenActual = [string]$token
  $payload = @{ usuario = $usuario; token = $script:TokenActual } | ConvertTo-Json -Depth 6
  Set-Content -Path $script:SessionPath -Value $payload -Encoding UTF8
}

function Invoke-ApiJson([string]$Metodo, [string]$Ruta, $Cuerpo = $null) {
  $base = Normalizar-UrlServidor $script:ServerUrl
  $sep = if ($Ruta.Contains('?')) { '&' } else { '?' }
  $url = if ($Metodo -eq 'GET') { "$base$Ruta$sep" + "_t=$([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds())" } else { "$base$Ruta" }
  $headers = @{ 'Accept' = 'application/json'; 'X-App-PC-Version' = $script:APP_VERSION }
  if (-not [string]::IsNullOrWhiteSpace($script:TokenActual)) {
    $headers['Authorization'] = "Bearer $($script:TokenActual)"
  }
  try {
    if ($Metodo -eq 'POST' -and $null -ne $Cuerpo) {
      $json = $Cuerpo | ConvertTo-Json -Depth 6
      $bytes = [System.Text.Encoding]::UTF8.GetBytes($json)
      $res = Invoke-RestMethod -Uri $url -Method Post -Headers $headers -Body $bytes -ContentType 'application/json; charset=utf-8' -TimeoutSec 12
    } else {
      $res = Invoke-RestMethod -Uri $url -Method Get -Headers $headers -TimeoutSec 12
    }
    return @{ ok = $true; data = $res; error = '' }
  } catch {
    $msg = $_.Exception.Message
    if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
      try {
        $ed = $_.ErrorDetails.Message | ConvertFrom-Json
        if ($ed.detail) { $msg = [string]$ed.detail }
      } catch {}
    }
    return @{ ok = $false; data = $null; error = $msg }
  }
}

function Get-TemaCategoria([string]$cat) {
  $c = ([string]$cat).ToLower()
  if ($c -eq 'incidencia') {
    return @{
      Etiqueta = 'INCIDENCIA OPERATIVA'
      Primario = [System.Drawing.Color]::FromArgb(190, 18, 60)
      Hover    = [System.Drawing.Color]::FromArgb(159, 18, 57)
      FondoBox = [System.Drawing.Color]::FromArgb(255, 241, 242)
    }
  }
  if ($c -eq 'contenido_actualizado') {
    return @{
      Etiqueta = 'NUEVO CONTENIDO / ACTUALIZADO'
      Primario = [System.Drawing.Color]::FromArgb(4, 120, 87)
      Hover    = [System.Drawing.Color]::FromArgb(6, 95, 70)
      FondoBox = [System.Drawing.Color]::FromArgb(240, 253, 250)
    }
  }
  return @{
    Etiqueta = 'NUEVA PUBLICACIÓN'
    Primario = [System.Drawing.Color]::FromArgb(40, 45, 140)
    Hover    = [System.Drawing.Color]::FromArgb(30, 34, 112)
    FondoBox = [System.Drawing.Color]::FromArgb(248, 250, 252)
  }
}

function Formatear-FechaNotif([string]$iso) {
  if ([string]::IsNullOrWhiteSpace($iso)) { return 'Recién publicado' }
  try {
    return ([DateTime]::Parse($iso)).ToLocalTime().ToString('dd/MM · HH:mm')
  } catch { return 'Recién publicado' }
}
`
}

export default { generarBloqueWinFormsNucleo }
