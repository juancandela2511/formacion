# Guía Óptima de Despliegue en Servidor (Docker solo como encapsulador)

Esta arquitectura garantiza que **Docker únicamente encapsula los procesos**, mientras que **100% de tu base de datos, tus modelos de IA y tus respaldos viven físicamente en el disco duro del servidor**:

```text
/ruta/del/proyecto/
 ├── datos_servidor/
 │    ├── postgres/   <-- Datos reales de PostgreSQL (fuera de Docker)
 │    ├── ollama/     <-- Modelos reales de IA (fuera de Docker)
 │    └── backups/    <-- Respaldos diarios automáticos en .sql plano
 ├── backend/publico/ <-- Contigo_Notificaciones_PC.exe (actualizable sin rebuild)
 ├── docker-compose.produccion.yml
 └── .env
```

---

## Paso 1 — Exportar tu base de datos actual (si ya tienes datos en tu PC)
Antes de subir al servidor, genera un respaldo `.sql` limpio desde tu contenedor actual:

```cmd
docker exec plataforma_base_datos pg_dump -U admin_capacitacion -d bd_capacitacion_ia --clean --if-exists > backup_migracion.sql
```

---

## Paso 2 — Actualizar la URL de producción en la App PC (`.exe`)
1. Abre `app-escritorio-pc/Program.cs` y cambia la línea 42 (`UrlServidorPorDefecto`) a tu dominio o IP real del servidor (ej. `http://192.168.1.50` o `https://formacion.tuempresa.com` — **sin `:8000`**, porque Nginx hace proxy de `/api/` en el mismo puerto!).
2. Recompila una sola vez en tu PC:
```cmd
cd /d "C:\Users\JuanSebastianCandela\Desktop\formacion\app-escritorio-pc"
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /out:..\backend\publico\Contigo_Notificaciones_PC.exe /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll /reference:Microsoft.CSharp.dll Program.cs
```

---

## Paso 3 — Subir al servidor y levantar todo en producción
En el servidor (Linux o Windows Server):

1. Copia el proyecto (sin `node_modules`) al servidor.
2. Crea las carpetas persistentes físicas fuera de Docker y tu `.env`:
```bash
mkdir -p datos_servidor/postgres datos_servidor/ollama datos_servidor/backups
cp .env.produccion.ejemplo .env
nano .env   # Cambia BD_CLAVE y CLAVE_SECRETA_JWT
```
3. Levanta toda la plataforma encapsulada:
```bash
docker compose -f docker-compose.produccion.yml up -d --build
```
4. Descarga el modelo de IA la primera vez (quedará guardado en `./datos_servidor/ollama`):
```bash
docker exec contigo_ollama_prod ollama pull qwen2.5:3b
```
5. *(Si exportaste datos en el Paso 1)* Restaura tu base de datos:
```bash
docker exec -i contigo_postgres_prod psql -U admin_capacitacion -d bd_capacitacion_ia < backup_migracion.sql
```

---

## ¿Qué pasa si pierdes acceso a Docker o falla Docker algún día?
**No pierdes absolutamente nada:**
1. **Tus datos de PostgreSQL** siguen intactos en `./datos_servidor/postgres/` y además tienes copias diarias legibles en `./datos_servidor/backups/backup_ultimo.sql`.
2. **Tus modelos de Ollama** siguen intactos en `./datos_servidor/ollama/` (no hay que volver a descargarlos).
3. **Si quieres correr todo SIN Docker (emergencia):**
   - Instalas PostgreSQL 16 normal en el servidor y restauras: `psql -U postgres -d bd_capacitacion_ia < datos_servidor/backups/backup_ultimo.sql`.
   - Arrancas Node.js directo (`cd backend && npm start`) y sirves `frontend/dist`.
4. **Si reinstalas Docker desde cero:**
   - Solo vuelves a ejecutar `docker compose -f docker-compose.produccion.yml up -d` y Docker monta automáticamente `./datos_servidor/postgres` y `./datos_servidor/ollama` con toda tu información exactamente como estaba.

---

## Optimización de RAM (Servidor de 8 GB)
- **Nginx (Frontend)**: ~10 MB RAM (límite 128 MB)
- **Backend Node.js**: ~90 MB RAM (límite 768 MB)
- **PostgreSQL 16**: ~150 MB RAM (límite 1 GB)
- **Respaldo diario**: ~15 MB RAM (límite 128 MB)
- **Ollama (`qwen2.5:3b`)**: ~2.5 GB RAM (límite 4 GB, descarga de RAM tras 30 min inactivo)
- **Seguridad de red**: Puertos `5432` (BD), `11434` (IA) y `8000` (API) enlazados únicamente a `127.0.0.1`; solo el puerto `80` (o `443` con HTTPS/Caddy/Nginx) queda expuesto hacia afuera.

---

## Cómo actualizar el servidor en producción (`openmediavault` — `192.168.220.77:8090`)

Cada vez que hagas cambios en tu PC y quieras publicarlos en el servidor de la empresa:

### 1. En tu PC (PowerShell en `c:\Users\JuanSebastianCandela\Desktop\formacion`)
```powershell
git add .
git commit -m "descripcion del cambio"
git push origin main
```

### 2. En el servidor (`root@openmediavault:/opt/formacion`)
Forma rápida usando el script incluido:
```bash
bash actualizar_servidor.sh
```

O manualmente paso a paso *(seguro: no toca `.env` ni `datos_servidor/`)*:
```bash
git fetch origin main
git reset --hard origin/main
docker compose -f docker-compose.produccion.yml up -d --build frontend backend
```

### 3. En el navegador (`http://192.168.220.77:8090`)
Presiona **`Ctrl + Shift + R`** para recargar sin caché.
