import * as THREE from 'three'
import { canvasTex, damp, extrude, roundRect, Spring, TAU } from './util.js'
import { loadImage } from './emblem.js'
import { asset } from '../asset.js'

const loader = new THREE.TextureLoader()
const loadTex = (src) => new Promise((ok) => loader.load(asset(src), (t) => { t.colorSpace = THREE.NoColorSpace; ok(t) }, undefined, () => ok(null)))

/* ───────── monitor: plays an mp4 if there is one, otherwise a still on a bad signal ───────── */
export class Monitor {
  constructor(mat) {
    this.group = new THREE.Group()
    const w = 16 / 9, h = 1
    const outer = roundRect(w + 0.17, h + 0.17, 0.11)
    outer.holes.push(roundRect(w - 0.01, h - 0.01, 0.05))
    const bezel = new THREE.Mesh(extrude(outer, 0.13, 0.025, 3), new THREE.MeshPhysicalMaterial({ color: 0x19191b, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 }))
    const back = new THREE.Mesh(extrude(roundRect(w * 0.8, h * 0.76, 0.12), 0.24, 0.09, 4), mat.dark)
    back.position.z = -0.2
    bezel.castShadow = back.castShadow = bezel.receiveShadow = true
    const g = new THREE.PlaneGeometry(w, h, 32, 20), p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2)
      p.setZ(i, 0.045 * (1 - x * x) * (1 - y * y))
    }
    this.osd = canvasTex(1024, 576, (c, W, H, v, hot) => {
      c.clearRect(0, 0, W, H)
      if (!v) return
      c.font = '40px "VCR OSD Mono", monospace'
      c.textBaseline = 'top'
      const label = (s, x, y, right) => {
        const tw = c.measureText(s).width
        const X = right ? x - tw : x
        c.fillStyle = 'rgba(0,0,0,.78)'
        c.fillRect(X - 10, y - 8, tw + 20, 52)
        c.fillStyle = '#fff'
        c.fillText(s, X, y)
      }
      label(hot ? 'PLAY \u25B6' : 'PAUSE', 44, 40)
      label(v.year, W - 44, 40, true)
      // wrap the title so it always fits
      const words = v.title.toUpperCase().split(' '), lines = ['']
      for (const q of words) c.measureText(lines.at(-1) + ' ' + q).width > W - 100 ? lines.push(q) : (lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + q)
      lines.reverse().forEach((s, i) => label(s, 44, H - 84 - i * 54))
    })
    this.u = {
      uTex: { value: null }, uOsd: { value: this.osd }, uTime: { value: 0 }, uHot: { value: 0 }, uDim: { value: 0 }, uSeed: { value: Math.random() * 10 }, uLive: { value: 0 }, uOsdOn: { value: 1 },
    }
    this.screen = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * vec3((uv.x - .5) * .5, (uv.y - .5) * .5, 1.)); vV = -normalize(m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: /* glsl */ `
        precision highp float; varying vec2 vUv; varying vec3 vN, vV;
        uniform sampler2D uTex, uOsd; uniform float uTime, uHot, uDim, uSeed, uLive, uOsdOn;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float n1(float x){ float i = floor(x), f = fract(x); return mix(h(vec2(i, 1.)), h(vec2(i + 1., 1.)), f * f * (3. - 2. * f)); }
        void main(){
          float bad = (1. - uHot) * (1. - uLive * .7) + .12;
          vec2 u = vUv;
          float wob = (n1(u.y * 9. + uTime * 1.3 + uSeed) - .5) * .018 * bad;
          float bar = smoothstep(.05, .0, abs(u.y - fract(uTime * .11 + uSeed)));
          wob += bar * .03 * bad * (h(vec2(floor(uTime * 20.), floor(u.y * 90.))) - .3);
          // stills breathe so nothing on the wall is ever frozen
          float z = 1. - (1. - uLive) * (.035 + .022 * sin(uTime * .5 + uSeed) + uHot * .05);
          vec2 q = (u - .5) * z + .5 + (1. - uLive) * vec2(sin(uTime * .33 + uSeed), cos(uTime * .27 + uSeed)) * .012; q.x += wob;
          float s = .0035 * bad + .0008;
          vec3 c = vec3(texture2D(uTex, q + vec2(s, 0.)).r, texture2D(uTex, q).g, texture2D(uTex, q - vec2(s, 0.)).b);
          c += (h(floor(u * vec2(420., 240.)) + floor(uTime * 24.)) - .5) * .16 * bad; c += bar * .06 * bad;
          c *= .9 + .1 * sin(u.y * 3.14159 * 240.);
          vec4 o = texture2D(uOsd, u + vec2(wob * .6, 0.)); c = mix(c, o.rgb / max(o.a, .001), o.a * uOsdOn);
          vec2 e = abs(u - .5) * 2.; c *= 1. - .35 * pow(max(e.x, e.y), 7.);
          c *= mix(1., .42, uDim); c *= 1. + uHot * .08;
          float fr = pow(1. - max(dot(normalize(vN), vV), 0.), 3.);
          float gl = smoothstep(.0, .35, u.x * .6 + u.y - 1.12) * .10; c += fr * .25 + gl;
          gl_FragColor = vec4(pow(max(c, 0.), vec3(2.2)), 1.);
        }`,
    }))
    this.screen.position.z = 0.03
    this.group.add(bezel, back, this.screen)
    this.live = null
  }
  async set(video) {
    this.stop()
    this.video = video
    this.osd.redraw(video, false)
    if (!video) return
    const still = await loadTex(video.poster)
    if (this.video !== video) return
    this.still = still
    this.u.uTex.value = still
    const src = video.loop || video.file
    if (src) {
      const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'metadata', crossOrigin: 'anonymous', src: asset(src) })
      this.live = v
      this.liveTex = new THREE.VideoTexture(v)
      this.liveTex.colorSpace = THREE.NoColorSpace
      v.addEventListener('playing', () => { if (this.live === v) { this.u.uTex.value = this.liveTex; this.u.uLive.value = 1 } })
    }
  }
  /** Local clips run whenever the monitor wall is on screen, and pause when it folds away. */
  setPlaying(on) {
    if (!this.live || on === this.playing) return
    this.playing = on
    on ? this.live.play().catch(() => {}) : this.live.pause()
  }
  stop() {
    this.live?.pause()
    this.live?.removeAttribute('src')
    this.liveTex?.dispose()
    this.live = this.liveTex = null
    this.playing = false
    this.u.uLive.value = 0
  }
  update(dt, t, hot, dim) {
    if (hot !== this.wasHot) this.osd.redraw(this.video, (this.wasHot = hot))
    this.u.uTime.value = t
    this.u.uHot.value = damp(this.u.uHot.value, hot ? 1 : 0, 9, dt)
    this.u.uDim.value = damp(this.u.uDim.value, dim, 7, dt)
  }
}

/* ───────── turntable ───────── */
export class Deck {
  constructor(mat) {
    this.group = new THREE.Group()
    this.tilt = new THREE.Group()
    this.group.add(this.tilt)
    this.disc = new THREE.Group()
    const R = 1
    const base = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.07, R * 1.1, 0.09, 96).rotateX(Math.PI / 2), mat.steel)
    base.position.z = -0.075
    // strobe dots around the platter edge
    const dots = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 8).rotateX(Math.PI / 2), mat.dark, 90)
    const m = new THREE.Matrix4()
    for (let i = 0; i < 90; i++) dots.setMatrixAt(i, m.makeTranslation(Math.cos((i / 90) * TAU) * 1.035, Math.sin((i / 90) * TAU) * 1.035, -0.028))
    // the vinyl: polar UVs so the anisotropic highlight sweeps round like a real record
    const vg = new THREE.RingGeometry(0.31, R, 128, 24), uv = vg.attributes.uv, pos = vg.attributes.position
    for (let i = 0; i < uv.count; i++) {
      const x = pos.getX(i), y = pos.getY(i)
      uv.setXY(i, (i % 129) / 128, (Math.hypot(x, y) - 0.31) / 0.69)
    }
    const groove = canvasTex(4, 512, (g) => {
      for (let y = 0; y < 512; y++) {
        const gap = [92, 93, 210, 211, 330, 331, 332, 431].includes(y)
        const v = gap ? 40 : 120 + Math.random() * 120
        g.fillStyle = `rgb(${v},${v},${v})`
        g.fillRect(0, y, 4, 1)
      }
    })
    groove.colorSpace = THREE.NoColorSpace
    const vinyl = new THREE.Mesh(vg, new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.36, metalness: 0.35, anisotropy: 0.92, anisotropyRotation: Math.PI / 2, roughnessMap: groove, bumpMap: groove, bumpScale: 0.5, clearcoat: 0.25, envMapIntensity: 1.5 }))
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.03, 128, 1, true).rotateX(Math.PI / 2), mat.dark)
    edge.position.z = -0.015
    this.label = canvasTex(512, 512, (g, w, h, title = 'TEST BEAT') => {
      g.fillStyle = '#e8352c'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#ffd9c4'
      g.beginPath()
      g.arc(256, 256, 236, 0, TAU)
      g.arc(256, 256, 226, 0, TAU, true)
      g.fill()
      g.textAlign = 'center'
      g.fillStyle = '#fff'
      g.font = '700 132px UnifrakturCook, serif'
      g.fillText('Tripp', 256, 196)
      g.font = '34px "VCR OSD Mono", monospace'
      g.fillText(title.toUpperCase().slice(0, 18), 256, 356)
      g.font = '24px "VCR OSD Mono", monospace'
      g.fillText('33 1/3 RPM', 256, 396)
    })
    const label = new THREE.Mesh(new THREE.CircleGeometry(0.315, 64), new THREE.MeshStandardMaterial({ map: this.label, roughness: 0.75 }))
    label.position.z = 0.004
    const pin = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.05, 4, 12).rotateX(Math.PI / 2), mat.chrome)
    pin.position.z = 0.03
    this.disc.add(dots, vinyl, edge, label, pin)
    for (const o of [base, vinyl, edge]) o.castShadow = o.receiveShadow = true
    label.receiveShadow = true
    // tonearm
    this.tone = new THREE.Group()
    this.tone.position.set(1.16, 0.78, 0.09)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.2, 32).rotateX(Math.PI / 2), mat.steel)
    const curve = new THREE.CatmullRomCurve3([[0, 0.28, 0.06], [0, 0, 0.07], [0, -0.55, 0.07], [-0.06, -0.86, 0.06], [-0.17, -1.03, 0.045]].map((v) => new THREE.Vector3(...v)))
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.019, 12), mat.chrome)
    const weight = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.15, 28), mat.dark)
    weight.position.set(0, 0.29, 0.06)
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.16, 0.04), mat.shell)
    head.position.set(-0.2, -1.09, 0.04)
    head.rotation.z = -0.55
    this.tone.add(post, tube, weight, head)
    this.tone.traverse((o) => (o.castShadow = true))
    this.tilt.add(base, this.disc, this.tone)
    this.spin = 0
    this.arm = 0.28
    this.playing = false
    this.scrub = 0
  }
  update(dt, progress, beat) {
    if (this.held) this.spin = 0
    else this.spin = damp(this.spin, this.playing ? -3.49 : 0, this.playing ? 3 : 1.6, dt)
    this.disc.rotation.z += this.spin * dt
    const want = this.playing || this.held ? -0.30 - progress * 0.28 : 0.24
    this.arm = damp(this.arm, want, 3.2, dt)
    this.tone.rotation.z = this.arm
    this.tilt.rotation.x = -0.42 + beat * 0.02
    this.tilt.rotation.y = 0.16
  }
}

/* ───────── merch mock-ups ───────── */
export async function makeMerch(item, mat) {
  // hangs from its own origin, so rotating `hang` swings it like something on a hook
  const g = new THREE.Group(), hang = new THREE.Group(), swing = new THREE.Group()
  g.add(hang)
  hang.add(swing)
  swing.position.y = -1.1
  const mesh = (geo, m, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, m)
    o.position.set(x, y, z)
    o.castShadow = o.receiveShadow = true
    swing.add(o)
    return o
  }
  const art = item.art ? await loadImage(item.art).catch(() => null) : null
  const tick = []
  if (item.kind === 'tee') {
    const s = new THREE.Shape()
    s.moveTo(-0.34, 1.02).quadraticCurveTo(0, 0.78, 0.34, 1.02).lineTo(0.62, 0.94).lineTo(1.24, 0.36).lineTo(0.9, 0.0).lineTo(0.66, 0.2).lineTo(0.7, -1.16).lineTo(-0.7, -1.16).lineTo(-0.66, 0.2).lineTo(-0.9, 0.0).lineTo(-1.24, 0.36).lineTo(-0.62, 0.94).closePath()
    const cloth = new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.94, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(0x8a8a98) })
    const geo = extrude(s, 0.06, 0.11, 7, 10)
    mesh(geo, cloth, 0, -0.42)
    if (art) {
      const t = canvasTex(512, 640, (c, w, h) => {
        c.clearRect(0, 0, w, h)
        c.imageSmoothingEnabled = false
        c.drawImage(art, 66, 120, 380, 380)
        c.textAlign = 'center'
        c.fillStyle = '#fff'
        c.font = '700 150px UnifrakturCook, serif'
        c.fillText('Tripp', w / 2, 128)
        c.font = '38px "VCR OSD Mono", monospace'
        c.fillText('TOO MUCH', w / 2, 570)
      })
      const p = mesh(new THREE.PlaneGeometry(1.02, 1.275), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 }), 0, -0.55, 0.146)
      p.castShadow = false
    }
    const wire = new THREE.CatmullRomCurve3([[0, 0.78, 0], [-0.02, 1.0, 0], [0.14, 1.12, 0], [0.13, 1.3, 0], [-0.05, 1.32, 0], [-0.1, 1.2, 0]].map((v) => new THREE.Vector3(...v)))
    mesh(new THREE.TubeGeometry(wire, 40, 0.026, 10), mat.chrome)
  } else if (item.kind === 'tape') {
    const shell = new THREE.MeshPhysicalMaterial({ color: 0xffc2a3, roughness: 0.25, clearcoat: 0.8, transmission: 0, envMapIntensity: 0.8 })
    mesh(extrude(roundRect(2.3, 1.46, 0.1), 0.2, 0.04, 4), shell, 0, -0.42)
    const lab = canvasTex(1024, 512, (c, w, h) => {
      c.fillStyle = '#f7f3ea'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#e8352c'
      c.fillRect(0, 330, w, 60)
      c.fillStyle = '#1b2be0'
      c.fillRect(0, 390, w, 60)
      c.fillStyle = '#121212'
      c.font = '700 190px UnifrakturCook, serif'
      c.fillText('Tripp', 50, 190)
      c.font = '56px "VCR OSD Mono", monospace'
      c.fillText('MIX TAPE', 610, 100)
      c.fillText('SIDE A', 610, 170)
    })
    mesh(new THREE.PlaneGeometry(2.0, 1.0), new THREE.MeshStandardMaterial({ map: lab, roughness: 0.7 }), 0, -0.29, 0.144)
    mesh(extrude(roundRect(1.1, 0.4, 0.19), 0.02, 0.008, 2), mat.dark, 0, -0.42, 0.15)
    for (const x of [-0.32, 0.32]) {
      const reel = mesh(new THREE.TorusGeometry(0.125, 0.035, 10, 28), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), x, -0.42, 0.175)
      for (let i = 0; i < 6; i++) {
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.03), reel.material)
        tooth.position.set(Math.cos((i / 6) * TAU) * 0.085, Math.sin((i / 6) * TAU) * 0.085, 0)
        tooth.rotation.z = (i / 6) * TAU - Math.PI / 2
        reel.add(tooth)
      }
      tick.push((dt, hot) => (reel.rotation.z -= dt * (hot ? 5 : 0.8)))
    }
    mesh(new THREE.TorusGeometry(0.15, 0.025, 10, 32), mat.chrome, -0.95, 0.44, 0)
    const cord = new THREE.CatmullRomCurve3([[-0.95, 0.58, 0], [-0.5, 0.92, 0], [0, 1.12, 0]].map((v) => new THREE.Vector3(...v)))
    mesh(new THREE.TubeGeometry(cord, 24, 0.02, 8), mat.chrome)
  } else {
    const t = canvasTex(768, 1024, (c, w, h) => {
      c.fillStyle = '#fbfaf6'
      c.fillRect(0, 0, w, h)
      const cut = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = '#fff'; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 14; c.shadowOffsetY = 4; c.fill(); c.shadowColor = 'transparent' }
      if (art) {
        cut(250, 270, 205)
        c.fillStyle = '#58ffa4'
        c.beginPath(); c.arc(250, 270, 188, 0, TAU); c.fill()
        c.imageSmoothingEnabled = false
        c.drawImage(art, 90, 100, 330, 330)
      }
      const eye = (x, y, r, a) => { cut(x, y, r + 14); c.fillStyle = '#050505'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r * 0.9, 0, TAU); c.fill(); c.fillStyle = '#050505'; c.beginPath(); c.arc(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, r * 0.45, 0, TAU); c.fill() }
      eye(590, 170, 92, 2.4)
      eye(590, 400, 92, 3.6)
      c.fillStyle = '#e8352c'
      c.shadowColor = 'rgba(0,0,0,.3)'; c.shadowBlur = 12; c.shadowOffsetY = 4
      c.beginPath(); c.roundRect(50, 530, 668, 210, 105); c.fill()
      c.shadowColor = 'transparent'
      c.textAlign = 'center'; c.fillStyle = '#fff'
      c.font = '700 190px UnifrakturCook, serif'
      c.fillText('Tripp', 384, 698)
      c.fillStyle = '#1b2be0'; c.fillRect(50, 790, 400, 170)
      c.fillStyle = '#fff'; c.font = '54px "VCR OSD Mono", monospace'
      c.fillText('PLEASE', 250, 862); c.fillText('STAND BY', 250, 924)
      c.fillStyle = '#ffc2a3'; c.beginPath(); c.arc(600, 876, 104, 0, TAU); c.fill()
      c.fillStyle = '#121212'; c.font = '700 96px UnifrakturCook, serif'; c.fillText('404', 600, 908)
    })
    const geo = new THREE.PlaneGeometry(1.65, 2.2, 20, 26), p = geo.attributes.position, base = p.array.slice()
    mesh(geo, new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.35, clearcoat: 0.5, side: THREE.DoubleSide }), 0, -0.45)
    let peel = 0.25
    tick.push((dt, hot) => {
      peel = damp(peel, hot ? 1 : 0.25, 6, dt)
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1]
        const d = Math.max(0, (x - y) * 0.707 - 0.75)
        p.setXYZ(i, x - d * d * 0.35 * peel, y + d * d * 0.35 * peel, Math.sin(x * 1.6 + 0.6) * 0.06 + d * d * 1.5 * peel)
      }
      p.needsUpdate = true
      geo.computeVertexNormals()
    })
    mesh(new THREE.BoxGeometry(0.34, 0.16, 0.12), mat.steel, 0, 0.68, 0.02)
    mesh(new THREE.TorusGeometry(0.17, 0.026, 10, 32), mat.chrome, 0, 0.92, 0)
  }
  return { group: g, hang, tick }
}

/* ───────── tip light for the antenna ───────── */
export function makeTip(mat) {
  const g = new THREE.Group()
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 20), new THREE.MeshPhysicalMaterial({ color: 0xff2a1a, emissive: 0xff2010, emissiveIntensity: 0.6, roughness: 0.2, clearcoat: 1 }))
  ball.castShadow = true
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 10, 28), mat.chrome)
  g.add(ball, collar)
  g.userData.ball = ball
  return g
}

/* ───────── the double helix: one strand is people, the other is the work ───────── */
export class Helix {
  /** a, b: lists of { key, object } hung on each strand */
  constructor(mat, a, b, linked) {
    this.group = new THREE.Group()
    this.spin = new THREE.Group()
    this.group.add(this.spin)
    this.linked = linked
    const N = Math.max(a.length, b.length), TURNS = 1.75, L = 1
    this.at = (u, strand, R = 1) => {
      const t = u * TURNS * TAU + strand * Math.PI
      return new THREE.Vector3((u - 0.5) * L, Math.cos(t) * R, Math.sin(t) * R)
    }
    this.N = N
    this.nodes = []
    this.parts = []
    const red = mat.shell, peach = new THREE.MeshPhysicalMaterial({ color: 0xf2b497, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 })
    this.strandMat = [red, peach]
    const u = (i) => (i + 0.5) / N
    for (const [s, list] of [[0, a], [1, b]]) {
      for (let i = 0; i < N; i++) {
        const it = list[i]
        if (!it) continue
        const hold = new THREE.Group()
        hold.add(it.object)
        it.object.position.z += 0.75 // clear of the strand it hangs on
        this.spin.add(hold)
        this.nodes.push({ ...it, hold, u: u(i), s, hover: new Spring(0, 170, 15), size: it.size ?? 1 })
      }
    }
    this.mat = mat
    this.phase = 0
    this.vel = 0
  }
  /** Rebuilds the backbone for the window shape: len along the axis, R across it. */
  shape(len, R, vertical, item) {
    this.vertical = vertical
    this.len = len
    this.R = R
    this.item = item
    for (const o of this.parts) { this.spin.remove(o); o.geometry.dispose() }
    this.parts = []
    const P = (u, s) => { const v = this.at(u, s, R); v.x *= len; return v }
    const put = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; this.spin.add(o); this.parts.push(o); return o }
    for (const s of [0, 1]) {
      const pts = Array.from({ length: 90 }, (_, i) => P(-0.06 + (i / 89) * 1.12, s))
      put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.13, 14), this.strandMat[s])
      for (const e of [0, 89]) put(new THREE.SphereGeometry(0.13, 18, 12), this.strandMat[s]).position.copy(pts[e])
    }
    const rungs = this.N * 3
    for (let i = 0; i < rungs; i++) {
      const u = (i + 0.5) / rungs, a = P(u, 0), b = P(u, 1), d = b.clone().sub(a)
      const r = put(new THREE.CylinderGeometry(0.045, 0.045, d.length(), 10), this.mat.chrome)
      r.position.copy(a).addScaledVector(d, 0.5)
      r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    }
    for (const n of this.nodes) n.hold.position.copy(P(n.u, n.s))
    this.group.rotation.z = vertical ? -Math.PI / 2 : 0
  }
  update(dt, t, amount, hot, still) {
    this.group.visible = amount > 0.01
    if (!this.group.visible) return
    if (!this.held) {
      this.vel = damp(this.vel, still ? 0 : hot ? 0.02 : 0.38, hot ? 7 : 2.2, dt)
      this.phase += this.vel * dt
    }
    // it winds itself up as it arrives
    this.spin.rotation.x = this.phase + (1 - amount) * 5
    this.group.scale.setScalar(Math.max(0.001, amount))
    const friends = hot ? this.linked(hot) : null
    for (const n of this.nodes) {
      const on = n.key === hot, near = friends?.includes(n.key)
      const h = n.hover.to(on ? 1 : near ? 0.55 : 0, dt)
      n.hold.position.x = (n.u - 0.5) * this.len * (1 - h * 0.09)
      // cancel the rotation so every item keeps facing out of the screen
      n.hold.rotation.set(-this.spin.rotation.x, 0, 0)
      if (this.vertical) n.hold.quaternion.multiply(QUARTER)
      const front = Math.sin(n.u * 1.75 * TAU + n.s * Math.PI + this.spin.rotation.x)
      n.hold.scale.setScalar(this.item * n.size * (0.86 + 0.16 * front) * (1 + h * 0.5) * (hot && !on && !near ? 0.86 : 1))
      n.tick?.(dt, t, on, h)
    }
  }
}
const QUARTER = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2)
