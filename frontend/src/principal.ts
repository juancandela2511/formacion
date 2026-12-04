// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/principal.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Es el punto de entrada de Vue 3. Crea la instancia de la aplicación a partir
//   del componente raíz `Aplicacion.vue` y la monta dentro del contenedor HTML
//   `#aplicacion` definido en `frontend/index.html`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `createApp` de la librería oficial `vue`.
//   - Importa el componente raíz desde: `frontend/src/Aplicacion.vue`.
//   - Es invocado por: `frontend/index.html`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import { createApp } from 'vue'`) importa la
// función núcleo de Vue 3 para inicializar la aplicación web reactiva.
import { createApp } from 'vue'
import './estilos/sistema_diseno.css'
import Aplicacion from './Aplicacion.vue'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí definimos el selector del elemento DOM donde vivirá toda la interfaz.
const SELECTOR_RAIZ_DOM = '#aplicacion'

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// Aquí creamos la instancia de la aplicación Vue 3 pasándole el componente
// principal `Aplicacion.vue`.
const instanciaVue = createApp(Aplicacion)

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí pintamos la aplicación en pantalla montándola en `#aplicacion`.
instanciaVue.mount(SELECTOR_RAIZ_DOM)
