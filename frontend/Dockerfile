# ==============================================================================
# MAPA DEL ARCHIVO: frontend/Dockerfile
# ------------------------------------------------------------------------------
# ¿Qué hace exactamente este archivo en el sistema?
#   Construye el contenedor Docker exclusivo para el Frontend hecho 100% en
#   Vue 3 + Vite + TypeScript + Tailwind CSS.
#
# ¿Con qué otros archivos se conecta?
#   - Es invocado por: `docker-compose.yml` (servicio `frontend`).
#   - Instala las dependencias de Vue 3 definidas en: `frontend/package.json`.
#   - Arranca el servidor de desarrollo Vite que sirve: `frontend/index.html` y
#     `frontend/src/principal.ts`.
# ==============================================================================

# [BLOQUE 1 - IMPORTACIONES DE IMAGEN BASE]:
# Aquí traemos la imagen oficial ligera de Node.js 20 sobre Alpine Linux.
# La primera línea ejecutiva (`FROM node:20-alpine`) prepara el entorno para
# ejecutar Vite, TypeScript y Vue 3.
FROM node:20-alpine

# [BLOQUE 2 - VARIABLES Y ESTADOS DEL CONTENEDOR]:
# Aquí definimos `/app` como la carpeta de trabajo dentro del contenedor.
WORKDIR /app

# [BLOQUE 3 - LÓGICA DE INSTALACIÓN Y PREPARACIÓN]:
# Aquí copiamos primero `package.json`, instalamos los paquetes con `npm install`
# y luego copiamos el resto de archivos de Vue 3 (`.vue` y `.ts`).
COPY package.json ./
RUN npm install

COPY . .

# [BLOQUE 4 - EXPORTACIÓN / INTERFAZ DE RED]:
# Aquí exponemos el puerto 5173 y lanzamos Vite escuchando en todas las
# interfaces de red (`--host 0.0.0.0`) para que puedas abrirlo en tu navegador.
EXPOSE 5173
CMD ["npm", "run", "desarrollo", "--", "--host", "0.0.0.0", "--port", "5173"]
