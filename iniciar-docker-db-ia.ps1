# ==============================================================================
# Script de arranque rapido: Base de Datos (PostgreSQL 16) + IA (Ollama) en Docker
# Uso en PowerShell desde la raiz del proyecto:
#   .\iniciar-docker-db-ia.ps1
# ==============================================================================

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "=== Verificando Docker Desktop ===" -ForegroundColor Cyan
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: Docker no esta instalado o no esta en el PATH." -ForegroundColor Red
  exit 1
}

docker info *> $null
if ($LASTEXITCODE -ne 0) {
  Write-Host "ERROR: Docker Desktop no esta corriendo. Abre Docker Desktop y vuelve a intentar." -ForegroundColor Red
  exit 1
}

Write-Host "=== Levantando contenedores Docker: PostgreSQL 16 (DB) + Ollama (IA) ===" -ForegroundColor Cyan
docker compose up -d

Write-Host ""
Write-Host "=== Estado de contenedores ===" -ForegroundColor Green
docker compose ps

Write-Host ""
Write-Host "=== Verificando descarga del modelo IA (qwen2.5:3b) ===" -ForegroundColor Yellow
Write-Host "Si es la primera vez, el contenedor 'plataforma_ollama_modelo_init' esta descargando el modelo en segundo plano."
Write-Host "Puedes ver el progreso en vivo con:" -ForegroundColor White
Write-Host "  docker logs -f plataforma_ollama_modelo_init" -ForegroundColor Cyan
Write-Host ""
Write-Host "=== Conexiones listas para tu app ===" -ForegroundColor Green
Write-Host "  PostgreSQL 16 : postgresql://admin_capacitacion:clave_segura_123@localhost:5432/bd_capacitacion_ia"
Write-Host "  Ollama IA     : http://localhost:11434 (modelo: qwen2.5:3b)"
Write-Host ""
Write-Host "Ahora puedes arrancar tu app local (o levantar todo en Docker con 'docker compose --profile app up -d --build'):" -ForegroundColor White
Write-Host "  1) cd backend  && npm run dev" -ForegroundColor Cyan
Write-Host "  2) cd frontend && npm run dev" -ForegroundColor Cyan
Write-Host "  Verifica salud integral en: http://localhost:8000/api/salud" -ForegroundColor Gray
Write-Host ""
