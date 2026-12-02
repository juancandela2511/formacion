# Evaluación de Viabilidad en Servidor de 8 GB de RAM y Solicitud Corporativa (TI / Compras / Gerencia)

Este documento define la arquitectura técnica adoptada para la **Plataforma de Formación y Actividades Interactivas** respetando la restricción real de un servidor de **8 GB de RAM**, y detalla con precisión **qué recursos solicitar a TI, Compras y Gerencia** en lugar de una licencia genérica.

---

## 1. Viabilidad Técnica en un Servidor de 8 GB de RAM

### Presupuesto Real de Memoria (8 GB totales = 8,192 MB)

| Componente | Consumo Estimado en RAM | Estrategia Adoptada |
|---|---|---|
| Sistema Operativo Linux + Docker Engine | ~900 MB – 1.2 GB | Mantener servicios mínimos en el host |
| PostgreSQL 16 (Docker `base_datos`) | ~500 MB – 1.0 GB | Configuración ligera (`shared_buffers=256MB`), solo metadatos y JSON |
| Backend Node.js + Express | ~250 MB – 450 MB | Sin procesamiento multimedia ni FFmpeg en el servidor |
| Frontend Vue 3 (archivos estáticos / Nginx) | ~60 MB – 150 MB | Servido como bundle estático liviano |
| Margen operativo / picos de tráfico | ~1.5 GB – 2.0 GB | Reserva obligatoria para evitar caídas *OOM Killer* |
| **Total seguro sin IA pesada local** | **~3.2 GB – 4.8 GB** | **100% estable en 8 GB de RAM** |

### ¿Qué NO debe ejecutarse en el servidor de 8 GB?

1. **Renderizado local de video (FFmpeg / Stable Video / ComfyUI / Avatares locales):**
   - Un solo render de video consume entre **6 GB y 24 GB de RAM/VRAM** y bloquea la CPU al 100%, provocando la caída inmediata de PostgreSQL y de la plataforma web para todos los aprendices.
   - **Solución implementada:** El servidor **no renderiza video**. En el modo ligero actual genera cápsulas explicativas estructuradas en JSON reproducidas directamente en el navegador del cliente (con narración Web Speech API), y está preparado para recibir URLs MP4 de una **API externa de generación de video en la nube**.
2. **Modelos grandes de IA locales (LLMs > 7B en Ollama):**
   - Un modelo de 7B–8B ocupa ~5.5–6.5 GB de RAM por sí solo; en un servidor de 8 GB compite con PostgreSQL y colapsa bajo múltiples usuarios simultáneos.
   - Incluso `qwen2.5:3b` (~2.3–3.0 GB RAM) deja muy poco margen si crecen los usuarios concurrentes.
   - **Solución implementada:** Dejar Ollama solo para pruebas piloto o migrar la generación de texto/preguntas/juegos a una **API corporativa de LLM** (0 MB de RAM local en el servidor).
3. **Ejecución de juegos en el servidor:**
   - **Solución implementada:** Las **7 plantillas clásicas** (*Tipo Mario, Pac-Man, Culebrita, Tetris, Sopa de Letras, Crucigrama y Ahorcado*) se ejecutan **100% en el navegador del aprendiz** (HTML5/JS/SVG). El servidor únicamente entrega un JSON de ~2–5 KB por juego.

---

## 2. Qué Solicitar Exactamente a TI / Compras / Gerencia

En lugar de pedir una "licencia genérica de IA", presenta esta solicitud desglosada en **3 rubros específicos, medibles y con presupuesto controlado**:

### Solicitud 1: Almacenamiento en la Nube o Servidor de Archivos Corporativo
- **Para qué se necesita:** Alojar videos MP4 explicativos, PDFs pesados, presentaciones e infografías sin llenar el disco ni saturar el ancho de banda del servidor de 8 GB.
- **Qué pedir a TI / Compras:**
  - Un bucket de almacenamiento de objetos (**AWS S3**, **Azure Blob Storage**, **Cloudflare R2** o **Google Cloud Storage**), o en su defecto un repositorio interno con URLs directas HTTPS (ej. servidor de archivos corporativo / SharePoint con enlaces de streaming).
  - Capacidad inicial recomendada: **50 GB a 100 GB** (escalable por consumo).
  - Permisos: 1 credencial de subida para el backend y acceso de lectura (o URLs firmadas) para los aprendices.
- **Costo referencial estimado:** USD \$2 – \$10 / mes (almacenamiento de objetos estándar).

### Solicitud 2: API / Servicio de Generación de Video con Presupuesto Controlado
- **Para qué se necesita:** Permitir que el Formador ingrese un prompt puntual en *"Crear Contenido -> Generador de Videos IA"* y obtenga un video profesional con presentador/animación, previsualizándolo antes de publicarlo en el feed.
- **Qué pedir a Compras / Gerencia:**
  - Acceso API (no solo cuenta web manual) a un proveedor empresarial de generación de video por consumo o plan corporativo con **tope mensual de gasto** (*billing cap*), por ejemplo:
    - **HeyGen API** o **Synthesia API** (ideales para videos corporativos explicativos con presentador y voz en español), o
    - **Google Veo / Vertex AI** o **Runway API** (para cápsulas visuales dinámicas).
  - Regla de control de costos: Solo el rol **Formador** puede generar videos, con **vista previa obligatoria** y reutilización permanente en el feed (se genera una vez y lo ven cientos de aprendices sin costo adicional).
- **Costo referencial estimado:** USD \$30 – \$100 / mes según volumen de minutos generados (ej. 10–30 cápsulas cortas de 1–2 minutos al mes).

### Solicitud 3: Acceso a API de LLM Corporativo *(o Ampliación de RAM del Servidor)*
- **Para qué se necesita:** Generar preguntas de los quices diarios/finales, contenido JSON de los 7 juegos educativos, guiones de cápsulas y respuestas del tutor IA con alta precisión y **cero saturación de RAM**.
- **Qué pedir a TI / Compras (elegir Opción A recomendada o Opción B):**
  - **Opción A (Recomendada — Menor costo y mayor estabilidad en 8 GB):**
    - Solicitar una **API Key corporativa con límite mensual de consumo** en **Google Gemini API / Vertex AI**, **Azure OpenAI** o **OpenAI API** (acuerdo empresarial sin entrenamiento con datos privados).
    - Consumo estimado para formación corporativa (cientos de quices/juegos/consultas al mes): **USD \$10 – \$30 / mes**.
    - Ventaja: libera ~3 GB de RAM del servidor de 8 GB y responde en 1–3 segundos.
  - **Opción B (Solo si por política interna la IA debe ser 100% local / On-Premise):**
    - Solicitar a TI la **ampliación del servidor a mínimo 16 GB de RAM** (ideal **32 GB RAM** o GPU dedicada de 8–12 GB VRAM) para correr Ollama + PostgreSQL + App concurrentemente sin cuellos de botella.

---

## 3. Resumen Ejecutivo para Presentar a Gerencia

> *"La plataforma ya está diseñada para operar de forma estable en el servidor actual de 8 GB de RAM ejecutando los 7 juegos interactivos y las cápsulas en el navegador del cliente. Para escalar la generación profesional de videos y la IA sin riesgos de caída del servidor, solicitamos únicamente 3 habilitaciones con presupuesto acotado: **(1)** almacenamiento de archivos/nube (50–100 GB), **(2)** API de generación de video con tope mensual para uso exclusivo de formadores, y **(3)** API de LLM corporativo (o ampliación a 16–32 GB de RAM si se mantiene 100% local)."*
