#!/usr/bin/env bash
set -euo pipefail

# Actualiza la plataforma en producción (openmediavault:/opt/formacion)
# SIN tocar .env ni la carpeta persistente datos_servidor/ (PostgreSQL, Ollama, backups).

echo "▶ Descargando últimos cambios desde GitHub (origin/main)..."
git fetch origin main
git reset --hard origin/main

echo "▶ Commit activo:"
git log -n 1 --oneline

echo "▶ Reconstruyendo y reiniciando frontend y backend..."
docker compose -f docker-compose.produccion.yml up -d --build frontend backend

echo "✅ Servidor actualizado correctamente en http://192.168.220.77:8090"
