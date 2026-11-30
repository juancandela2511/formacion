<!-- ============================================================================
MAPA DEL ARCHIVO: frontend/src/componentes/LogoContigo.vue
---------------------------------------------------------------------------------
¿Qué hace exactamente este archivo en el sistema?
  Renderiza con fidelidad 1:1 el logotipo oficial de **contigo CALL CENTER**:
  - `solo-dibujo`: Círculo azul `#26287A` con el agente, diadema y corbata.
  - `hero-grande`: Letras grandes **`contıgo`** y **`CALL CENTER`** del Login.
  - `completo`: Letras + dibujo circular a la derecha tal cual la imagen oficial.

¿Con qué otros archivos se conecta?
  - Es utilizado por: `VistaInicioSesion.vue`, `BarraNavegacion.vue`,
    `PortadaCuadernoScroll.vue` y `EscenaScrollEstudiante.vue`.
============================================================================= -->

<script setup lang="ts">
// [BLOQUE 1 - IMPORTACIONES]:
// Aquí declaramos las propiedades del logotipo en Vue 3.
// La primera línea ejecutiva (`withDefaults(defineProps<...>(), ...)`) define el modo.
withDefaults(
  defineProps<{
    modo?: 'solo-dibujo' | 'solo-letras' | 'completo' | 'hero-grande'
    tamanoDibujo?: number
  }>(),
  {
    modo: 'completo',
    tamanoDibujo: 54,
  },
)

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// No requiere estado mutable ya que renderiza vectores SVG puros de alta precisión.

// [BLOQUE 3 - LÓGICA Y FUNCIONES]:
// El selector `v-if` / `v-else-if` elige la variante solicitada por cada vista.
</script>

<!-- [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
Aquí pintamos en pantalla los trazos SVG exactos del logo de Contigo Call Center. -->
<template>
  <!-- 1. SOLO EL DIBUJO CIRCULAR DEL LOGO DE LA EMPRESA -->
  <div v-if="modo === 'solo-dibujo'" class="inline-flex items-center select-none">
    <svg :width="tamanoDibujo" :height="tamanoDibujo" viewBox="0 0 100 100" fill="none" aria-label="Logo Contigo Call Center">
      <defs>
        <clipPath id="recorteCirculoContigo"><circle cx="50" cy="50" r="47" /></clipPath>
      </defs>
      <circle cx="50" cy="50" r="47" fill="#26287A" />
      <g clip-path="url(#recorteCirculoContigo)">
        <path d="M42 42 C42 22, 82 22, 82 42" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" />
        <path d="M46 43 L54 34 L70 34 L78 43" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="33" y="41" width="11" height="21" rx="5.5" fill="#26287A" stroke="#FFFFFF" stroke-width="4.4" />
        <rect x="80" y="41" width="11" height="21" rx="5.5" fill="#26287A" stroke="#FFFFFF" stroke-width="4.4" />
        <path d="M44 43 L44 55 C44 69, 53 76, 62 76 C71 76, 80 69, 80 55 L80 43" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" />
        <path d="M41 59 L58 66" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" />
        <rect x="56" y="61.5" width="14" height="9" rx="4.5" fill="#FFFFFF" />
        <rect x="60.5" y="64.5" width="5" height="3" rx="1.5" fill="#26287A" />
        <path d="M31 98 L33 88 C34 81, 41 78, 51 78 L73 78 C83 78, 90 81, 91 88 L93 98" stroke="#FFFFFF" stroke-width="4.6" stroke-linecap="round" />
        <path d="M48 78 L62 96 L76 78" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M58 78 L55 88 M66 78 L69 88" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" />
      </g>
    </svg>
  </div>

  <!-- 2. LETRAS GRANDES IDÉNTICAS A LAS DEL LOGO (Para el título del Login) -->
  <div v-else-if="modo === 'hero-grande'" class="inline-block select-none">
    <svg viewBox="0 0 540 165" class="h-auto w-full max-w-[520px]" fill="none" aria-label="contigo CALL CENTER">
      <text x="2" y="104" fill="#1E1E1E" font-family="'Montserrat', 'Plus Jakarta Sans', 'Inter', sans-serif" font-size="112" font-weight="600" letter-spacing="-3.5">
        contıgo
      </text>
      <text x="10" y="144" fill="#2E3180" font-family="'Montserrat', 'Plus Jakarta Sans', 'Inter', sans-serif" font-size="33.5" font-weight="600" letter-spacing="1.6">
        CALL CENTER
      </text>
    </svg>
  </div>

  <!-- 3. LOGO COMPLETO (Letras + Dibujo circular a la derecha) -->
  <div v-else class="inline-flex items-center gap-3 select-none">
    <svg viewBox="0 0 360 110" class="h-10 w-auto sm:h-11" fill="none">
      <text x="2" y="72" fill="#1E1E1E" font-family="'Montserrat', 'Plus Jakarta Sans', 'Inter', sans-serif" font-size="76" font-weight="600" letter-spacing="-2.4">
        contıgo
      </text>
      <text x="8" y="100" fill="#2E3180" font-family="'Montserrat', 'Plus Jakarta Sans', 'Inter', sans-serif" font-size="22.5" font-weight="600" letter-spacing="1.2">
        CALL CENTER
      </text>
    </svg>
    <svg :width="tamanoDibujo" :height="tamanoDibujo" viewBox="0 0 100 100" fill="none">
      <defs>
        <clipPath id="recorteCirculoContigoCompleto"><circle cx="50" cy="50" r="47" /></clipPath>
      </defs>
      <circle cx="50" cy="50" r="47" fill="#26287A" />
      <g clip-path="url(#recorteCirculoContigoCompleto)">
        <path d="M42 42 C42 22, 82 22, 82 42" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" />
        <path d="M46 43 L54 34 L70 34 L78 43" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="33" y="41" width="11" height="21" rx="5.5" fill="#26287A" stroke="#FFFFFF" stroke-width="4.4" />
        <rect x="80" y="41" width="11" height="21" rx="5.5" fill="#26287A" stroke="#FFFFFF" stroke-width="4.4" />
        <path d="M44 43 L44 55 C44 69, 53 76, 62 76 C71 76, 80 69, 80 55 L80 43" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" />
        <path d="M41 59 L58 66" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" />
        <rect x="56" y="61.5" width="14" height="9" rx="4.5" fill="#FFFFFF" />
        <rect x="60.5" y="64.5" width="5" height="3" rx="1.5" fill="#26287A" />
        <path d="M31 98 L33 88 C34 81, 41 78, 51 78 L73 78 C83 78, 90 81, 91 88 L93 98" stroke="#FFFFFF" stroke-width="4.6" stroke-linecap="round" />
        <path d="M48 78 L62 96 L76 78" stroke="#FFFFFF" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M58 78 L55 88 M66 78 L69 88" stroke="#FFFFFF" stroke-width="3.6" stroke-linecap="round" />
      </g>
    </svg>
  </div>
</template>
