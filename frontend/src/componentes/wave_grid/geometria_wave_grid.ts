// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/wave_grid/geometria_wave_grid.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Define la configuración, constantes geométricas y el shader GLSL
//   personalizado de desplazamiento de ondas (`overrideVertexWaveGrid`) para
//   el fondo 3D interactivo de inicio de sesión.
//
// ¿Con qué otros archivos se conecta?
//   - Consumido por: `../motor_wave_grid.ts`.
// ==============================================================================

// [BLOQUE 1 - CONTRATO Y CONSTANTES DE GEOMETRÍA]:
export interface ConfigWaveGrid {
  base: string
  crest: string
  grid: number
  gap: number
  amplitude: number
  waveSpeed: number
  trail: number
  tilt: number
  shadows: boolean
  sizePercent: number
  yaw: number
}

export const MAX_TRAIL_WAVE_GRID = 128
export const CUBE_WIDTH_WAVE_GRID = 0.8
export const CUBE_HEIGHT_WAVE_GRID = 3

function clamp(v: number, lo: number, hi: number, fb: number): number {
  return Math.max(lo, Math.min(hi, typeof v === 'number' && isFinite(v) ? v : fb))
}

// [BLOQUE 2 - CÁLCULO DE PARÁMETROS Y SHADER GLSL]:
export function calcularAjustesWaveGrid(cfg: ConfigWaveGrid) {
  const grid = 2 * Math.round(11 + clamp(cfg.grid, 1, 20, 20)) - 1
  const gap = clamp(cfg.gap, 0, 20, 2) * 0.025
  return {
    grid,
    gap,
    bounds: grid * (CUBE_WIDTH_WAVE_GRID + gap),
    waveSpeed: 1.0 + clamp(cfg.waveSpeed, 1, 20, 6) * 0.85,
    frequency: 1.2,
    waveWidth: 3.12,
    amplitude: clamp(cfg.amplitude, 0, 20, 20) * 0.075,
    maxHeight: 0.15 + clamp(cfg.amplitude, 0, 20, 20) * 0.055,
    jitter: 0.2,
    fadeTime: 0.3 + clamp(cfg.trail, 1, 20, 9) * 0.22,
    trailSpacing: 0.14,
    rippleStrength: 3.04,
    tilt: clamp(cfg.tilt, 0, 20, 4) * 0.035,
    parallax: 0.048,
    span: 0.5 * (100 / clamp(cfg.sizePercent, 20, 200, 100)),
    yaw: (clamp(cfg.yaw, -180, 180, 0) * Math.PI) / 180,
  }
}

export function overrideVertexWaveGrid(vs: string): string {
  return vs
    .replace(
      '#include <common>',
      `#include <common>
      #define MAX_TRAIL ${MAX_TRAIL_WAVE_GRID}
      varying float vHeight; attribute vec2 aOffset; uniform sampler2D uTrailTexture;
      uniform int uTrailCount; uniform float uWaveSpeed, uWaveFreq, uWaveWidth, uFadeTime, uAmplitude, uJitter, uMaxHeight;
      vec2 hash2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453123)-0.5;}`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vHeight = 0.0;
      if(position.y > 0.0){
        vec2 worldXZ = aOffset + hash2(aOffset)*uJitter; float waveHeight = 0.0, totalWeight = 0.0;
        for(int i=0;i<MAX_TRAIL;i++){
          if(i>=uTrailCount) break;
          vec4 td = texture2D(uTrailTexture, vec2((float(i)+0.5)/float(MAX_TRAIL), 0.5));
          float dist = length(worldXZ - td.rg); float relDist = dist - uWaveSpeed*td.b;
          float lead = uWaveWidth*(relDist>0.0?0.3:1.0);
          float weight = exp(-td.b/uFadeTime)*exp(-(relDist*relDist)/(lead*lead))*(1.0/(1.0+dist*0.1))*td.a;
          waveHeight += weight*(0.5+0.5*cos(uWaveFreq*relDist)); totalWeight += weight;
        }
        float d = clamp((waveHeight/max(totalWeight,1.0))*uAmplitude, 0.0, uMaxHeight);
        transformed.y += d; vHeight = d;
      }`,
    )
}
