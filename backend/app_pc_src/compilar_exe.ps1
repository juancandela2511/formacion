# ==============================================================================
# Compila el ejecutable nativo `backend/publico/Contigo_Notificaciones_PC.exe`
# usando el compilador .NET Framework integrado en Windows (cero dependencias).
# Uso: .\backend\app_pc_src\compilar_exe.ps1
# ==============================================================================

$Raiz = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$DestinoDir = Join-Path $Raiz "backend\publico"
if (-not (Test-Path $DestinoDir)) { New-Item -ItemType Directory -Path $DestinoDir -Force | Out-Null }
$SalidaExe = Join-Path $DestinoDir "Contigo_Notificaciones_PC.exe"

$Csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $Csc)) { $Csc = "C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe" }
if (-not (Test-Path $Csc)) {
  Write-Host "[ERROR] No se encontro csc.exe (.NET Framework 4)." -ForegroundColor Red
  exit 1
}

& $Csc /nologo /target:winexe /optimize+ /utf8output `
  /r:System.Windows.Forms.dll `
  /r:System.Drawing.dll `
  /r:System.Web.Extensions.dll `
  /out:$SalidaExe `
  (Join-Path $PSScriptRoot "NucleoApi.cs") `
  (Join-Path $PSScriptRoot "VentanasAuxiliares.cs") `
  (Join-Path $PSScriptRoot "VentanaNotificacion.cs") `
  (Join-Path $PSScriptRoot "Program.cs")

if ($LASTEXITCODE -eq 0) {
  Write-Host "`n[OK] Ejecutable compilado correctamente en: $SalidaExe" -ForegroundColor Green
} else {
  Write-Host "`n[ERROR] Fallo la compilacion." -ForegroundColor Red
  exit 1
}
