import * as THREE from 'three'

const FOV = 30

/** Renderer, camera, lights and the one post pass (tape damage, grain, scanlines). */
export class Stage {
  constructor(canvas, { reduced }) {
    this.reduced = reduced
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }))
    r.shadowMap.enabled = true
    r.shadowMap.type = THREE.PCFShadowMap
    r.setClearColor(0x0b0b0c, 1)
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(FOV, 1.6, 0.5, 80)
    this.coarse = matchMedia('(pointer: coarse)').matches
    this.maxDpr = Math.min(devicePixelRatio || 1, this.coarse ? 1.75 : 2)
    this.dpr = this.maxDpr
    this.slow = 0

    this.scene.environment = this.makeEnv()
    this.scene.environmentIntensity = 0.85

    const key = (this.key = new THREE.DirectionalLight(0xffffff, 2.3))
    key.position.set(-5, 9, 14)
    key.castShadow = true
    key.shadow.mapSize.setScalar(this.coarse ? 1024 : 2048)
    Object.assign(key.shadow.camera, { left: -12, right: 12, top: 10, bottom: -10, near: 1, far: 40 })
    key.shadow.bias = -0.0006
    key.shadow.normalBias = 0.03
    key.shadow.radius = 5
    this.rim = new THREE.DirectionalLight(0xffffff, 1.6)
    this.rim.position.set(7, 3, -4)
    this.fill = new THREE.HemisphereLight(0xffffff, 0x3a2a28, 0.7)
    this.scene.add(key, this.rim, this.fill)

    // everything drops a real shadow onto the picture behind it
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 60), new THREE.ShadowMaterial({ opacity: 0.42 }))
    this.wall.position.z = -1.7
    this.wall.receiveShadow = true
    this.scene.add(this.wall)

    this.target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 })
    this.post = {
      uTex: { value: this.target.texture }, uTime: { value: 0 }, uGlitch: { value: 0 }, uRes: { value: new THREE.Vector2() }, uPx: { value: 1 },
    }
    this.postScene = new THREE.Scene()
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.post,
      depthTest: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */ `
        precision highp float; varying vec2 vUv; uniform sampler2D uTex; uniform float uTime, uGlitch, uPx; uniform vec2 uRes;
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec3 roll(vec3 x){ vec3 o = max(x - .82, 0.); return min(x, .82) + .18 * (1. - exp(-o / .18)); }
        void main(){
          vec2 uv = vUv; float g = uGlitch;
          float row = floor(uv.y * 48.); float tick = floor(uTime * 26.);
          uv.x += g * (h(vec2(row, tick)) - .5) * .11 * step(.55, h(vec2(row * 1.7, tick + 3.)));
          uv.y += g * g * .02 * sin(uTime * 60.);
          vec2 e = uv - .5; float edge = dot(e, e);
          vec2 s = vec2((.0006 + g * .010) + edge * .0016, 0.) * sign(e.x + .0001);
          vec3 c = vec3(texture2D(uTex, uv + s).r, texture2D(uTex, uv).g, texture2D(uTex, uv - s).b);
          c = pow(roll(c), vec3(1. / 2.2));
          float y = vUv.y * uRes.y / uPx;
          c *= 1. - .045 * step(1.5, mod(y, 3.));
          c += (h(floor(vUv * uRes / uPx) + tick * .13) - .5) * (.045 + g * .14);
          gl_FragColor = vec4(c, 1.);
        }`,
    })))
    this.glitch = 0
  }

  makeEnv() {
    // a small photo studio: big soft top light, strip boxes, a warm floor. Gives the steel something to reflect
    const s = new THREE.Scene()
    s.background = new THREE.Color(0x15161a)
    const box = (w, h, x, y, z, color, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }))
      m.position.set(x, y, z)
      m.lookAt(0, 0, 0)
      s.add(m)
    }
    box(16, 7, 0, 10, 3, '#ffffff', 5)
    box(3, 14, -11, 2, 3, '#dfeaff', 4)
    box(1.2, 14, -8, 1, 8, '#ffffff', 5)
    box(2.4, 14, 11, 3, 2, '#ffd9c8', 4)
    box(18, 2, 0, 2.5, 13, '#ffffff', 2.4)
    box(18, 9, 0, -10, 2, '#6b2b24', 1.4)
    box(20, 1, 0, -2.5, 12, '#22262e', 1)
    box(9, 9, 5, -3, 15, '#c9c4c0', 0.7)
    const pm = new THREE.PMREMGenerator(this.renderer)
    const t = pm.fromScene(s, 0.025).texture
    pm.dispose()
    return t
  }

  /** The frame is always at least 16 x 10 world units on wide screens and 7.4 wide on phones. */
  resize(w, h) {
    this.w = w
    this.h = h
    this.aspect = w / h
    this.portrait = this.aspect < 0.95
    this.viewH = this.portrait ? Math.max(7.6 / this.aspect, 11) : Math.max(10, 15.2 / this.aspect)
    this.viewW = this.viewH * this.aspect
    this.camera.aspect = this.aspect
    this.dist = this.viewH / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    this.camera.position.set(0, 0, this.dist)
    this.camera.far = this.dist + 40
    this.camera.updateProjectionMatrix()
    this.applyDpr()
  }
  applyDpr() {
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(this.w, this.h, false)
    const pw = Math.floor(this.w * this.dpr), ph = Math.floor(this.h * this.dpr)
    this.target.setSize(pw, ph)
    this.post.uRes.value.set(pw, ph)
    this.post.uPx.value = Math.max(1, this.dpr)
  }
  kick(v = 1) {
    if (!this.reduced) this.glitch = Math.max(this.glitch, v)
  }
  /** Drop resolution on machines that can't hold frame rate, never below 0.75x. */
  watch(dt) {
    this.slow = dt > 0.028 && dt < 0.2 ? this.slow + 1 : Math.max(0, this.slow - 2)
    if (this.slow > 50 && this.dpr > 0.75) {
      this.dpr = Math.max(0.75, this.dpr * 0.8)
      this.slow = 0
      this.applyDpr()
    }
  }
  render(dt, t, back) {
    back?.draw(this.renderer)
    this.glitch = Math.max(0, this.glitch - dt * 3.2)
    this.post.uGlitch.value = this.glitch * this.glitch
    this.post.uTime.value = this.reduced ? 1 : t
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(this.scene, this.camera)
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.postScene, this.postCam)
  }
}
