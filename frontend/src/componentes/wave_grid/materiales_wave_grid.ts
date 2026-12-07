// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/wave_grid/materiales_wave_grid.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Construye los uniforms, materiales con shaders personalizados, iluminación
//   y la malla instanciada de cubos de la escena WebGL 3D `WaveGridScene`.
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades desde: `./geometria_wave_grid.ts`.
//   - Consumido por: `../motor_wave_grid.ts`.
// ==============================================================================

import * as THREE from 'three'
import {
  CUBE_HEIGHT_WAVE_GRID,
  CUBE_WIDTH_WAVE_GRID,
  calcularAjustesWaveGrid,
  overrideVertexWaveGrid,
  type ConfigWaveGrid,
} from './geometria_wave_grid'

export interface WaveGridUniforms {
  uTrailTexture: { value: THREE.DataTexture | null }
  uTrailCount: { value: number }
  uFadeTime: { value: number }
  uWaveSpeed: { value: number }
  uWaveFreq: { value: number }
  uWaveWidth: { value: number }
  uAmplitude: { value: number }
  uJitter: { value: number }
  uMaxHeight: { value: number }
}

export interface ColorWaveUniforms {
  uColorBase: { value: THREE.Color }
  uColorHigh: { value: THREE.Color }
}

// Crea el diccionario inicial de uniforms de onda para los shaders instanciados.
export function crearUniformsWaveGrid(): WaveGridUniforms {
  return {
    uTrailTexture: { value: null },
    uTrailCount: { value: 0 },
    uFadeTime: { value: 2 },
    uWaveSpeed: { value: 6 },
    uWaveFreq: { value: 1.2 },
    uWaveWidth: { value: 3 },
    uAmplitude: { value: 0.4 },
    uJitter: { value: 0.2 },
    uMaxHeight: { value: 0.4 },
  }
}

// Configura las luces ambiente, principal (con sombras) y de relleno en la escena.
export function configurarLucesWaveGrid(scene: THREE.Scene, keyLight: THREE.DirectionalLight): void {
  scene.add(new THREE.AmbientLight(0xffffff, 0.5))
  keyLight.position.set(-20, 10, 6)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(1024, 1024)
  keyLight.shadow.radius = 6
  keyLight.shadow.normalBias = 0.04
  scene.add(keyLight)
  const fill = new THREE.DirectionalLight(0xffffff, 1.0)
  fill.position.set(10, 5, -3)
  scene.add(fill)
}

// Construye los materiales Phong y Depth con inyección de desplazamiento vertical en GPU.
export function crearMaterialesWaveGrid(
  cfg: ConfigWaveGrid,
  waveUniforms: WaveGridUniforms,
  colorUniforms: ColorWaveUniforms,
): { material: THREE.MeshPhongMaterial; depthMaterial: THREE.MeshDepthMaterial } {
  colorUniforms.uColorBase.value.set(cfg.base)
  colorUniforms.uColorHigh.value.set(cfg.crest)

  const material = new THREE.MeshPhongMaterial({ color: 0xffffff })
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, waveUniforms, colorUniforms)
    sh.vertexShader = overrideVertexWaveGrid(sh.vertexShader)
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vHeight;uniform vec3 uColorBase,uColorHigh;uniform float uMaxHeight;',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb = mix(uColorBase,uColorHigh,clamp(vHeight/uMaxHeight,0.0,1.0));',
      )
  }

  const depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  depthMaterial.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, waveUniforms)
    sh.vertexShader = overrideVertexWaveGrid(sh.vertexShader)
  }

  return { material, depthMaterial }
}

// Construye la malla instanciada de cubos, actualiza sombras y sincroniza los uniforms de onda.
export function construirMallaWaveGrid(
  cfg: ConfigWaveGrid,
  scene: THREE.Scene,
  material: THREE.MeshPhongMaterial,
  depthMaterial: THREE.MeshDepthMaterial,
  keyLight: THREE.DirectionalLight,
  waveUniforms: WaveGridUniforms,
): {
  geometry: THREE.BoxGeometry
  offsets: THREE.InstancedBufferAttribute
  mesh: THREE.InstancedMesh
} {
  const S = calcularAjustesWaveGrid(cfg)
  const count = S.grid * S.grid
  const geometry = new THREE.BoxGeometry(CUBE_WIDTH_WAVE_GRID, CUBE_HEIGHT_WAVE_GRID, CUBE_WIDTH_WAVE_GRID)
  const offsets = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2)
  geometry.setAttribute('aOffset', offsets)
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.customDepthMaterial = depthMaterial
  mesh.castShadow = true
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  scene.add(mesh)

  const spacing = CUBE_WIDTH_WAVE_GRID + S.gap
  const origin = ((S.grid - 1) * spacing) / 2
  const dummy = new THREE.Object3D()
  for (let i = 0; i < S.grid; i++) {
    for (let j = 0; j < S.grid; j++) {
      const idx = i * S.grid + j
      const x = i * spacing - origin
      const z = j * spacing - origin
      dummy.position.set(x, 0, z)
      dummy.updateMatrix()
      mesh.setMatrixAt(idx, dummy.matrix)
      offsets.setXY(idx, x, z)
    }
  }
  const reach = S.bounds * 0.7
  Object.assign(keyLight.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
  keyLight.shadow.camera.updateProjectionMatrix()
  waveUniforms.uFadeTime.value = S.fadeTime
  waveUniforms.uWaveSpeed.value = S.waveSpeed
  waveUniforms.uAmplitude.value = S.amplitude
  waveUniforms.uMaxHeight.value = S.maxHeight
  return { geometry, offsets, mesh }
}
