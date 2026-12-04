// ==============================================================================
// MAPA DEL ARCHIVO: frontend/src/componentes/motor_wave_grid.ts
// ------------------------------------------------------------------------------
// ¿Qué hace exactamente este archivo en el sistema?
//   Encapsula la clase WebGL / Three.js `WaveGridScene` para renderizar a
//   60 FPS la cuadrícula reactiva 3D del acceso corporativo.
//
// ¿Con qué otros archivos se conecta?
//   - Importa utilidades y shaders desde: `./wave_grid/geometria_wave_grid.ts`.
//   - Es consumido por: `frontend/src/componentes/LienzoCubosHero61.vue`.
// ==============================================================================

import * as THREE from 'three'
import {
  CUBE_HEIGHT_WAVE_GRID,
  CUBE_WIDTH_WAVE_GRID,
  type ConfigWaveGrid,
  MAX_TRAIL_WAVE_GRID,
  calcularAjustesWaveGrid,
  overrideVertexWaveGrid,
} from './wave_grid/geometria_wave_grid'

export type { ConfigWaveGrid }
export { calcularAjustesWaveGrid }

const Y_AXIS = new THREE.Vector3(0, 1, 0)

// [BLOQUE 1 - ESCENA THREE.JS DE CUBOS REACTIVOS]:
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
  private trailData = new Float32Array(MAX_TRAIL_WAVE_GRID * 4)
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

    this.trailTexture = new THREE.DataTexture(this.trailData, MAX_TRAIL_WAVE_GRID, 1, THREE.RGBAFormat, THREE.FloatType)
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
      sh.vertexShader = overrideVertexWaveGrid(sh.vertexShader)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHeight;uniform vec3 uColorBase,uColorHigh;uniform float uMaxHeight;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(uColorBase,uColorHigh,clamp(vHeight/uMaxHeight,0.0,1.0));')
    }
    this.depthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
    this.depthMaterial.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.waveUniforms)
      sh.vertexShader = overrideVertexWaveGrid(sh.vertexShader)
    }
    this.buildGrid()
    this.bindEvents()
  }

  private buildGrid() {
    const S = calcularAjustesWaveGrid(this.cfg)
    const count = S.grid * S.grid
    this.geometry = new THREE.BoxGeometry(CUBE_WIDTH_WAVE_GRID, CUBE_HEIGHT_WAVE_GRID, CUBE_WIDTH_WAVE_GRID)
    this.offsets = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2)
    this.geometry.setAttribute('aOffset', this.offsets)
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, count)
    this.mesh.customDepthMaterial = this.depthMaterial
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)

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
        this.mesh.setMatrixAt(idx, dummy.matrix)
        this.offsets.setXY(idx, x, z)
      }
    }
    const reach = S.bounds * 0.7
    Object.assign(this.keyLight.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach })
    this.keyLight.shadow.camera.updateProjectionMatrix()
    this.waveUniforms.uFadeTime.value = S.fadeTime
    this.waveUniforms.uWaveSpeed.value = S.waveSpeed
    this.waveUniforms.uAmplitude.value = S.amplitude
    this.waveUniforms.uMaxHeight.value = S.maxHeight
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
      if (this.trail.length >= MAX_TRAIL_WAVE_GRID) this.trail.shift()
      this.trail.push({ x: p.x, z: p.z, age: 0, strength: str })
      this.lastPoint = { x: p.x, z: p.z }
    }
    const onDown = (e: PointerEvent) => {
      const p = hitGround(e)
      if (!p) return
      if (this.trail.length >= MAX_TRAIL_WAVE_GRID) this.trail.shift()
      this.trail.push({ x: p.x, z: p.z, age: 0, strength: 3.04 })
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerdown', onDown)
    this.unbind = () => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerdown', onDown) }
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
      const count = Math.min(this.trail.length, MAX_TRAIL_WAVE_GRID)
      for (let i = 0; i < count; i++) {
        this.trailData.set([this.trail[i].x, this.trail[i].z, this.trail[i].age, this.trail[i].strength], i * 4)
      }
      this.trailTexture.needsUpdate = true
      this.waveUniforms.uTrailCount.value = count
      this.easedPointer.lerp(this.pointer, 1 - Math.exp(-dt * 2.4))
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

export default WaveGridScene
