// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/motor_wave_grid.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la clase WebGL / Three.js `WaveGridScene` y los shaders GLSL
//   personalizados (`overrideVertex`) del componente oficial **Originkit "Wave Grid"**
//   para que `LienzoCubosHero61.vue` lo monte limpiamente manteniendo cada
//   archivo por debajo de las 200 líneas.
//
// ¿Con qué otros archivos se conecta?
//   - Importa `* as THREE from 'three'`.
//   - Es consumido por: `frontend/src/componentes/LienzoCubosHero61.vue`.
// ==============================================================================

// [BLOQUE 1 - IMPORTACIONES]:
// Aquí traemos herramientas o código de otros archivos para usarlos aquí.
// La primera línea ejecutiva (`import * as THREE from 'three'`) importa el
// motor 3D WebGL Three.js.
import * as THREE from 'three'

// [BLOQUE 2 - VARIABLES Y ESTADOS]:
// Aquí declaramos las constantes geométricas y de ondas del shader de Wave Grid.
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

const MAX_TRAIL = 128
const CUBE_WIDTH = 0.8
const CUBE_HEIGHT = 3
const Y_AXIS = new THREE.Vector3(0, 1, 0)

// [BLOQUE 3 - LÓGICA Y FUNCIONES (SHADERS GLSL Y ESCENA THREE.JS)]:
// Aquí compilamos el vertex/fragment shader de desplazamiento de ondas e
// instanciamos los cubos 3D con sombras suaves PCFSoftShadowMap.
function clamp(v: number, lo: number, hi: number, fb: number): number {
  return Math.max(lo, Math.min(hi, typeof v === 'number' && isFinite(v) ? v : fb))
}

export function calcularAjustesWaveGrid(cfg: ConfigWaveGrid) {
  const grid = 2 * Math.round(11 + clamp(cfg.grid, 1, 20, 20)) - 1
  const gap = clamp(cfg.gap, 0, 20, 2) * 0.025
  return {
    grid,
    gap,
    bounds: grid * (CUBE_WIDTH + gap),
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

function overrideVertex(vs: string): string {
  return vs
    .replace(
      '#include <common>',
      `#include <common>
      #define MAX_TRAIL ${MAX_TRAIL}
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

export class WaveGridScene {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300)
  private material: THREE.MeshPhongMaterial
  private depthMaterial: THREE.MeshDepthMaterial
  private geometry: THREE.BoxGeometry | null = null
  private offsets: THREE.InstancedBufferAttribute | null = null
  private mesh: THREE.InstancedMesh | null = null
  private keyLight = new THREE.DirectionalLight(0xffffff, 4.0)
  private waveUniforms = {
    uTrailTexture: { value: null as THREE.DataTexture | null },
    uTrailCount: { value: 0 },
    uFadeTime: { value: 2 },
    uWaveSpeed: { value: 6 },
    uWaveFreq: { value: 1.2 },
    uWaveWidth: { value: 3 },
    uAmplitude: { value: 0.4 },
    uJitter: { value: 0.2 },
    uMaxHeight: { value: 0.4 },
  }
  private colorUniforms = {
    uColorBase: { value: new THREE.Color('#FFFFFF') },
    uColorHigh: { value: new THREE.Color('#282D8C') },
  }
  private trail: { x: number; z: number; age: number; strength: number }[] = []
  private trailData = new Float32Array(MAX_TRAIL * 4)
  private trailTexture: THREE.DataTexture
  private lastPoint: { x: number; z: number } | null = null
  private raycaster = new THREE.Raycaster()
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  private ndc = new THREE.Vector2()
  private hit = new THREE.Vector3()
  private pointer = new THREE.Vector2()
  private easedPointer = new THREE.Vector2()
  private width = 0
  private height = 0
  private frameId = 0
  private lastT = 0
  private disposed = false
  private unbind = () => {}

  constructor(private container: HTMLElement, private cfg: ConfigWaveGrid) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = cfg.shadows !== false
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    Object.assign(this.renderer.domElement.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' })
    container.appendChild(this.renderer.domElement)

    this.trailTexture = new THREE.DataTexture(this.trailData, MAX_TRAIL, 1, THREE.RGBAFormat, THREE.FloatType)
    this.trailTexture.needsUpdate = true
    this.waveUniforms.uTrailTexture.value = this.trailTexture

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.5))
    this.keyLight.position.set(-20, 10, 6)
    this.keyLight.castShadow = true
    this.keyLight.shadow.mapSize.set(1024, 1024)
    this.keyLight.shadow.radius = 6
    this.keyLight.shadow.normalBias = 0.04
    this.scene.add(this.keyLight)
    const fill = new THREE.DirectionalLight(0xffffff, 1.0)
    fill.position.set(10, 5, -3)
    this.scene.add(fill)

    this.colorUniforms.uColorBase.value.set(cfg.base)
    this.colorUniforms.uColorHigh.value.set(cfg.crest)
    this.material = new THREE.MeshPhongMaterial({ color: 0xffffff })
    this.material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.waveUniforms, this.colorUniforms)
      sh.vertexShader = overrideVertex(sh.vertexShader)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHeight;uniform vec3 uColorBase,uColorHigh;uniform float uMaxHeight;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(uColorBase,uColorHigh,clamp(vHeight/uMaxHeight,0.0,1.0));')
    }
    this.depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
    this.depthMaterial.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.waveUniforms)
      sh.vertexShader = overrideVertex(sh.vertexShader)
    }
    this.buildGrid()
    this.bindEvents()
  }

  private buildGrid() {
    const S = calcularAjustesWaveGrid(this.cfg)
    const count = S.grid * S.grid
    this.geometry = new THREE.BoxGeometry(CUBE_WIDTH, CUBE_HEIGHT, CUBE_WIDTH)
    this.offsets = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2)
    this.geometry.setAttribute('aOffset', this.offsets)
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count)
    this.mesh.customDepthMaterial = this.depthMaterial
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)

    const spacing = CUBE_WIDTH + S.gap
    const origin = ((S.grid - 1) * spacing) / 2
    const dummy = new THREE.Object3D()
    for (let i = 0; i < S.grid; i++) {
      for (let j = 0; j < S.grid; j++) {
        const idx = i * S.grid + j
        const x = i * spacing - origin
        const z = j * spacing - origin
        dummy.position.set(x, 0, z)
        dummy.updateMatrix()
        this.mesh.setMatrixAt(idx, dummy.matrix)
        this.offsets.setXY(idx, x, z)
      }
    }
    const reach = S.bounds * 0.7
    Object.assign(this.keyLight.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
    this.keyLight.shadow.camera.updateProjectionMatrix()
    Object.assign(this.waveUniforms.uFadeTime, { value: S.fadeTime })
    Object.assign(this.waveUniforms.uWaveSpeed, { value: S.waveSpeed })
    Object.assign(this.waveUniforms.uAmplitude, { value: S.amplitude })
    Object.assign(this.waveUniforms.uMaxHeight, { value: S.maxHeight })
  }

  private updateCamera() {
    const S = calcularAjustesWaveGrid(this.cfg)
    const aspect = Math.max(1, this.width) / Math.max(1, this.height)
    const dist = 14
    const a = S.tilt + this.easedPointer.y * S.parallax * 4
    const b = this.easedPointer.x * S.parallax * 6
    this.camera.position.set(-dist * Math.cos(a) * Math.sin(b), dist * Math.cos(a) * Math.cos(b), dist * Math.sin(a))
    this.camera.up.set(0, 0, -1)
    this.camera.position.applyAxisAngle(Y_AXIS, S.yaw)
    this.camera.up.applyAxisAngle(Y_AXIS, S.yaw)
    this.camera.lookAt(0, 0, 0)
    const vis = aspect < 1 ? (S.bounds * S.span) / aspect : S.bounds * S.span
    this.camera.aspect = aspect
    this.camera.fov = 2 * Math.atan(vis / 2 / dist) * (180 / Math.PI)
    this.camera.updateProjectionMatrix()
  }

  private bindEvents() {
    const el = this.renderer.domElement
    const hitGround = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) return null
      this.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      this.pointer.copy(this.ndc)
      this.raycaster.setFromCamera(this.ndc, this.camera)
      return this.raycaster.ray.intersectPlane(this.groundPlane, this.hit)
    }
    const onMove = (e: PointerEvent) => {
      const p = hitGround(e)
      if (!p) return
      let str = 0.35
      if (this.lastPoint) {
        const moved = Math.hypot(p.x - this.lastPoint.x, p.z - this.lastPoint.z)
        if (moved < 0.14) return
        str = Math.min(moved, 1.2)
      }
      if (this.trail.length >= MAX_TRAIL) this.trail.shift()
      this.trail.push({ x: p.x, z: p.z, age: 0, strength: str })
      this.lastPoint = { x: p.x, z: p.z }
    }
    const onDown = (e: PointerEvent) => {
      const p = hitGround(e)
      if (!p) return
      if (this.trail.length >= MAX_TRAIL) this.trail.shift()
      this.trail.push({ x: p.x, z: p.z, age: 0, strength: 3.04 })
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerdown', onDown)
    this.unbind = () => {
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerdown', onDown)
    }
  }

  start() {
    this.lastT = performance.now()
    const loop = () => {
      if (this.disposed) return
      this.frameId = requestAnimationFrame(loop)
      const now = performance.now()
      const dt = Math.min(0.05, Math.max(0, (now - this.lastT) / 1000))
      this.lastT = now
      const S = calcularAjustesWaveGrid(this.cfg)
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].age += dt
        if (this.trail[i].age > S.fadeTime * 4) this.trail.splice(i, 1)
      }
      const count = Math.min(this.trail.length, MAX_TRAIL)
      for (let i = 0; i < count; i++) {
        this.trailData.set([this.trail[i].x, this.trail[i].z, this.trail[i].age, this.trail[i].strength], i * 4)
      }
      this.trailTexture.needsUpdate = true
      this.waveUniforms.uTrailCount.value = count
      const k = 1 - Math.exp(-dt * 2.4)
      this.easedPointer.lerp(this.pointer, k)
      this.updateCamera()
      this.renderer.render(this.scene, this.camera)
    }
    loop()
  }

  setSize(w: number, h: number) {
    if (w > 0 && h > 0) {
      this.width = w
      this.height = h
      this.renderer.setSize(w, h, false)
      this.updateCamera()
    }
  }

  updateConfig(cfg: ConfigWaveGrid) {
    this.cfg = cfg
    this.colorUniforms.uColorBase.value.set(cfg.base)
    this.colorUniforms.uColorHigh.value.set(cfg.crest)
  }

  dispose() {
    this.disposed = true
    cancelAnimationFrame(this.frameId)
    this.unbind()
    this.geometry?.dispose()
    this.material.dispose()
    this.depthMaterial.dispose()
    this.trailTexture.dispose()
    this.renderer.dispose()
  }
}

// [BLOQUE 4 - EXPORTACIÓN / INTERFAZ]:
// Aquí exportamos `WaveGridScene` por defecto.
export default WaveGridScene
