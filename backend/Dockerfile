# ==============================================================================
# MAPA DEL ARCHIVO: backend/Dockerfile
# ------------------------------------------------------------------------------
# ¿Qué hace exactamente este archivo en el sistema?
#   Empaqueta el microservicio Backend en un contenedor aislado con Node.js 20,
#   instala las librerías (`express`, `pg`, `cors`, `dotenv`) y arranca el
#   servidor API de Node.js en el puerto 8000.
#
# ¿Con qué otros archivos se conecta?
#   - Es invocado por: `docker-compose.yml` (servicio `backend`).
#   - Instala las dependencias listadas en: `backend/package.json`.
#   - Ejecuta el código principal ubicado en: `backend/aplicacion/principal.js`.
# ==============================================================================

# [BLOQUE 1 - IMPORTACIONES DE IMAGEN BASE]:
# Aquí traemos la imagen oficial ligera de Node.js 20 sobre Alpine Linux.
# La primera línea ejecutiva (`FROM node:20-alpine`) define el entorno de
# ejecución de JavaScript/Node.js en el servidor.
FROM node:20-alpine

# [BLOQUE 2 - VARIABLES Y ESTADOS DEL CONTENEDOR]:
# Aquí configuramos la carpeta de trabajo `/app` dentro del contenedor.
WORKDIR /app

# [BLOQUE 3 - LÓGICA DE INSTALACIÓN Y PREPARACIÓN]:
# Aquí copiamos primero `package.json`, instalamos los paquetes con `npm install`
# y luego copiamos toda la carpeta `aplicacion` con el código en español.
COPY package.json ./
RUN npm install

COPY ./aplicacion ./aplicacion
COPY ./publico ./publico

# [BLOQUE 4 - EXPORTACIÓN / INTERFAZ DE RED]:
# Aquí abrimos el puerto 8000 y arrancamos el servidor Node.js.
EXPOSE 8000
CMD ["npm", "run", "desarrollo"]
