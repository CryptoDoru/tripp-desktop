import * as THREE from 'three'
import { Spring, canvasTex, clamp, damp, extrude, lerp, roundRect, smooth, TAU } from './util.js'

const BODY = { L: 5.3, H: 1.55, px: 1.95 }

function materials() {
  // brushed steel: long horizontal scratches in the roughness
  const brushed = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8a8a8a'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 1500; i++) {
      const v = 95 + Math.random() * 110
      g.fillStyle = `rgba(${v},${v},${v},.35)`
      g.fillRect(Math.random() * w - 60, Math.random() * h, 40 + Math.random() * 200, 1)
    }
  })
  brushed.colorSpace = THREE.NoColorSpace
  brushed.wrapS = brushed.wrapT = THREE.RepeatWrapping
  brushed.repeat.set(0.35, 1.3)
  return {
    steel: new THREE.MeshStandardMaterial({ color: 0xdfe3e8, metalness: 1, roughness: 0.42, roughnessMap: brushed, bumpMap: brushed, bumpScale: 0.12, envMapIntensity: 1.25 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xf2f4f7, metalness: 1, roughness: 0.09, envMapIntensity: 1.3 }),
    shell: new THREE.MeshPhysicalMaterial({ color: 0xe0261f, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.9 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.5, metalness: 0.2 }),
  }
}

/* Blade outlines, drawn along +x from the pivot. All are LEN long and get stretched to reach their slot. */
const LEN = 4
const blades = {
  blade() {
    const s = new THREE.Shape()
    s.moveTo(-0.2, -0.2).lineTo(2.9, -0.24).quadraticCurveTo(3.7, -0.2, LEN, 0.16).lineTo(3.2, 0.2).lineTo(-0.2, 0.2).closePath()
    const n = new THREE.Path()
    n.absellipse(1.5, 0.09, 0.34, 0.045, 0, TAU, false, 0)
    s.holes.push(n)
    return s
  },
  saw() {
    const s = new THREE.Shape()
    s.moveTo(-0.2, 0.2).lineTo(3.7, 0.2).quadraticCurveTo(LEN, 0.18, LEN, 0).lineTo(3.8, -0.18)
    for (let x = 3.7; x > 0.7; x -= 0.2) s.lineTo(x - 0.1, -0.31).lineTo(x - 0.2, -0.17)
    s.lineTo(-0.2, -0.2).closePath()
    return s
  },
  opener() {
    const s = new THREE.Shape()
    s.moveTo(-0.2, -0.2).lineTo(2.6, -0.2).lineTo(2.72, -0.02).quadraticCurveTo(2.95, 0.08, 3.08, -0.08).lineTo(3.05, -0.3).lineTo(3.6, -0.24).lineTo(LEN, -0.05).lineTo(LEN, 0.2).lineTo(-0.2, 0.2).closePath()
    return s
  },
  file() {
    const s = new THREE.Shape()
    s.moveTo(-0.2, -0.19).lineTo(3.6, -0.19).lineTo(LEN, -0.08).lineTo(LEN, 0.08).lineTo(3.6, 0.19).lineTo(-0.2, 0.19).closePath()
    for (let i = 0; i < 6; i++) {
      const h = new THREE.Path()
      h.absellipse(1 + i * 0.42, 0, 0.12, 0.07, 0, TAU, false, 0)
      s.holes.push(h)
    }
    return s
  },
}

/**
 * One fold-out tool. It hinges at the left or right rivet, and carries a payload at its tip
 * (an emblem, a monitor, a shirt...). Payloads live beside the knife, not inside it, so they
 * can fly up to the camera on their own when they are opened.
 */
export class Arm {
  constructor(gadget, { set, side, kind = 'blade', z = 0, payload, delay = 0, key }) {
    Object.assign(this, { gadget, set, side, payload, delay, key })
    this.slot = new THREE.Vector3()
    this.size = 1
    this.open = new Spring(0, 120, 14)
    this.hover = new Spring(0, 170, 15)
    this.focus = 0
    this.z = z
    if (kind === 'rod') {
      this.blade = new THREE.Group()
      for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075 - i * 0.015, 0.075 - i * 0.015, LEN / 4 + 0.02, 14), gadget.mat.chrome)
        m.rotation.z = Math.PI / 2
        m.position.x = LEN / 8 + (i * LEN) / 4
        m.castShadow = true
        this.blade.add(m)
      }
    } else {
      this.blade = new THREE.Mesh(gadget.bladeGeo(kind), gadget.mat.steel)
      this.blade.castShadow = this.blade.receiveShadow = true
    }
    gadget.root.add(this.blade)
    gadget.carry.add(payload)
    this.tmp = new THREE.Vector3()
  }
  update(dt, amount, focused, dim) {
    const { root } = this.gadget
    // stagger: each tool starts a moment after the last
    const want = focused ? 0 : smooth(this.delay * 0.45, this.delay * 0.45 + 0.55, amount)
    const o = this.open.to(want, dt)
    const h = this.hover.to(this.hot ? 1 : 0, dt)
    this.focus = damp(this.focus, focused ? 1 : 0, focused ? 6 : 9, dt)
    const px = this.side < 0 ? -BODY.px : BODY.px
    const s = root.scale.x
    const lx = (this.slot.x - root.position.x) / s - px, ly = (this.slot.y - root.position.y) / s
    let th = Math.atan2(ly, lx)
    const th0 = this.side < 0 ? 0 : Math.PI
    if (this.side > 0 && th < 0) th += TAU
    const a = lerp(th0, th, clamp(o, 0, 1.15))
    const len = lerp(0.8, Math.hypot(lx, ly) + h * 0.32, clamp(o, 0, 1.1))
    this.blade.visible = o > 0.01
    this.blade.position.set(px, 0, this.z)
    this.blade.rotation.z = a
    this.blade.scale.set(len / LEN, this.side < 0 ? 1 : -1, 1)
    // tip, in world space
    const p = this.tmp.set(px + Math.cos(a) * len, Math.sin(a) * len, this.z).multiplyScalar(s).applyEuler(root.rotation).add(root.position)
    p.z += this.slot.z + h * 0.7
    p.x *= 1 - h * 0.11 // lean in when it grows, so nothing leaves the screen
    if (this.pull) p.y += (this.pull.y - p.y) * h * 0.13
    const f = this.focus
    const g = this.gadget.focusSpot
    this.payload.position.set(lerp(p.x, g.x, f), lerp(p.y, g.y, f), lerp(p.z, g.z, f))
    const grow = clamp(o * 1.15 - 0.1, 0, 1.2)
    const sc = lerp(this.size * grow * (1 + h * (this.pull ? 0.12 : 0.2)) * (1 - dim * 0.12), this.size * (this.focusScale ?? this.gadget.focusScale), f)
    this.payload.scale.setScalar(Math.max(sc, 0.0001))
    this.payload.visible = sc > 0.01
    this.shown = o
  }
}

/** The swiss army knife. It has eyes because the old site had eyes. */
export class Gadget {
  constructor() {
    this.mat = materials()
    this.geo = {}
    this.group = new THREE.Group()
    this.root = new THREE.Group()
    this.carry = new THREE.Group()
    this.group.add(this.root, this.carry)
    this.arms = []
    this.focusSpot = new THREE.Vector3(0, 0, 3)
    this.focusScale = 2
    this.pose = { x: 0, y: 0, z: 0, s: 1, r: 0 }
    this.away = 0
    this.buildBody()
    this.buildFace()
    this.bounce = new Spring(0, 260, 9)
  }
  bladeGeo(kind) {
    return (this.geo[kind] ??= extrude(blades[kind](), 0.05, 0.018, 2, 10))
  }

  buildBody() {
    const { L, H, px } = BODY, m = this.mat
    const add = (geo, mat, z, parent = this.root) => {
      const o = new THREE.Mesh(geo, mat)
      o.position.z = z
      o.castShadow = o.receiveShadow = true
      parent.add(o)
      return o
    }
    const shell = extrude(roundRect(L, H, H / 2 - 0.001), 0.2, 0.12, 6, 40)
    add(shell, m.shell, 0.46)
    add(shell, m.shell, -0.46)
    const liner = extrude(roundRect(L - 0.04, H - 0.04, H / 2 - 0.03), 0.035, 0.008, 1, 40)
    for (const z of [0.27, 0.09, -0.09, -0.27]) add(liner, m.steel, z)
    // backspring: the bright bar you see along the closed edge
    for (const z of [0.18, 0, -0.18]) {
      const b = add(extrude(roundRect(L - 0.9, 0.3, 0.1), 0.09, 0.01, 1), m.chrome, z)
      b.position.y = -H / 2 + 0.17
    }
    const rivet = new THREE.CylinderGeometry(0.13, 0.13, 1.5, 28)
    rivet.rotateX(Math.PI / 2)
    for (const x of [-px, px]) add(rivet, m.chrome, 0).position.x = x
    const ring = add(new THREE.TorusGeometry(0.34, 0.045, 14, 44), m.chrome, 0)
    ring.position.set(L / 2 + 0.17, -0.42, 0)
    ring.rotation.y = 0.9
    this.ring = ring
  }

  buildFace() {
    const m = this.mat, R = 0.6
    this.eyes = []
    const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.6 })
    const black = new THREE.MeshPhysicalMaterial({ color: 0x050505, roughness: 0.12, clearcoat: 1, envMapIntensity: 0.9 })
    const cap = new THREE.SphereGeometry(R * 1.012, 40, 14, 0, TAU, 0, 0.72).rotateX(Math.PI / 2)
    const glint = new THREE.SphereGeometry(R * 1.03, 16, 8, 0, TAU, 0, 0.13).rotateX(Math.PI / 2 - 0.36).rotateY(0.3)
    const lidGeo = new THREE.SphereGeometry(R * 1.075, 40, 20, 0, TAU, 0, Math.PI / 2)
    for (const x of [-0.66, 0.66]) {
      const socket = new THREE.Group()
      socket.position.set(x, 0.66, 0.44)
      const ball = new THREE.Group()
      const w = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), white)
      w.castShadow = true
      this.glow ??= new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      const p = new THREE.Mesh(cap, black.clone())
      ball.add(w, p, new THREE.Mesh(glint, new THREE.MeshBasicMaterial({ color: 0xffffff })))
      const lid = new THREE.Mesh(lidGeo, m.shell)
      lid.castShadow = true
      const rim = new THREE.Mesh(new THREE.TorusGeometry(R * 1.04, 0.055, 12, 48), m.chrome)
      rim.position.z = -0.02
      socket.add(ball, lid, rim)
      this.root.add(socket)
      this.eyes.push({ socket, ball, lid, pupil: p })
    }
    // the mouth is a little LED sign
    this.ledText = 'TRIPP TOO MUCH'
    this.led = canvasTex(768, 96, (g, w, h, t = 0) => {
      g.fillStyle = '#120303'
      g.fillRect(0, 0, w, h)
      g.font = '64px "VCR OSD Mono", monospace'
      g.textBaseline = 'middle'
      g.fillStyle = '#ff5a46'
      const s = this.ledText.toUpperCase(), tw = g.measureText(s).width
      if (tw < w - 40) {
        g.textAlign = 'center'
        g.fillText(s, w / 2, h / 2 + 4)
      } else {
        g.textAlign = 'left'
        const gap = 120, off = (t * 150) % (tw + gap)
        g.fillText(s, -off + 24, h / 2 + 4)
        g.fillText(s, -off + 24 + tw + gap, h / 2 + 4)
      }
      g.fillStyle = 'rgba(0,0,0,.42)'
      for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2)
    })
    const frame = new THREE.Mesh(extrude(roundRect(3.24, 0.52, 0.12), 0.05, 0.03, 2), m.dark)
    frame.position.set(0, -0.36, 0.69)
    const led = new THREE.Mesh(new THREE.PlaneGeometry(3.06, 0.38), new THREE.MeshBasicMaterial({ map: this.led }))
    led.position.set(0, -0.36, 0.752)
    this.root.add(frame, led)
    this.blink = 0
    this.nextBlink = 1.5
    this.mood = 0.12
    this.lidNow = 1
    this.look = new THREE.Vector3(0, 0, 8)

    // laser eyes, as seen in several of the videos
    this.beams = []
    const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2)
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Group()
      for (const [r, c, o] of [[0.028, 0xffffff, 1], [0.075, 0xff4a30, 0.75], [0.17, 0xff1a10, 0.28]]) {
        const q = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
        q.scale.set(r, r, 1)
        q.userData.o = o
        b.add(q)
      }
      b.visible = false
      this.group.add(b)
      this.beams.push(b)
    }
    this.flareTex = canvasTex(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256)
      const r = g.createRadialGradient(128, 128, 0, 128, 128, 128)
      r.addColorStop(0, 'rgba(255,255,255,1)')
      r.addColorStop(0.12, 'rgba(255,150,110,.9)')
      r.addColorStop(0.4, 'rgba(255,30,16,.28)')
      r.addColorStop(1, 'rgba(255,0,0,0)')
      g.fillStyle = r
      g.fillRect(0, 0, 256, 256)
    })
    const sprite = () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flareTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }))
      s.visible = false
      this.group.add(s)
      return s
    }
    this.flares = [sprite(), sprite()]
    this.burn = sprite()
    this.shot = 0
  }

  say(text) {
    if (text === this.ledText) return
    this.ledText = text
    this.led.redraw(0)
    this.ledStart = null
  }
  fire(point) {
    this.shot = 1
    this.hit = point.clone()
    this.bounce.d -= 5
  }

  /** pose: where the knife sits. roll: the flip between sections. lookAt: world point the eyes follow. */
  update(dt, t, { pose, roll, lookAt, ptr, away, reduced }) {
    const r = this.root, P = this.pose
    for (const k in pose) P[k] = pose[k]
    this.away = damp(this.away, away ? 1 : 0, 6, dt)
    const b = this.bounce.to(0, dt)
    const idle = reduced ? 0 : Math.sin(t * 1.3) * 0.05
    r.position.set(P.x, P.y + idle - this.away * 9 + b * 0.12, P.z)
    r.scale.setScalar(P.s)
    r.rotation.set(roll + ptr.y * -0.06, 0, P.r + (reduced ? 0 : Math.sin(t * 0.9) * 0.012))
    this.group.rotation.y = damp(this.group.rotation.y, reduced ? 0 : ptr.x * 0.11, 4, dt)
    this.group.rotation.x = damp(this.group.rotation.x, reduced ? 0 : -ptr.y * 0.07, 4, dt)
    this.ring.rotation.x = Math.sin(t * 1.7) * 0.2 + b * 0.4
    this.group.updateMatrixWorld()

    this.look.lerp(lookAt, 1 - Math.exp(-12 * dt))
    const v = new THREE.Vector3()
    if (t > this.nextBlink) {
      this.blink = 1
      this.nextBlink = t + (Math.random() < 0.2 ? 0.25 : 2 + Math.random() * 4)
    }
    this.blink = Math.max(0, this.blink - dt * 6)
    const shut = Math.sin(clamp(this.blink) * Math.PI)
    this.lidNow = damp(this.lidNow, this.mood, 8, dt)
    const lid = lerp(-0.75, 1.5, clamp(Math.max(this.lidNow, shut, this.shot > 0.2 ? 0.22 : 0)))
    for (const e of this.eyes) {
      v.copy(this.look)
      e.socket.worldToLocal(v)
      const yaw = clamp(Math.atan2(v.x, Math.max(v.z, 0.6)), -0.85, 0.85)
      const pitch = clamp(Math.atan2(v.y, Math.hypot(v.x, Math.max(v.z, 0.6))), -0.75, 0.75)
      e.ball.rotation.set(-pitch, yaw, 0, 'YXZ')
      e.lid.rotation.x = lid
      e.pupil.material.emissive.setRGB(this.shot * 6, this.shot * 0.5, this.shot * 0.2)
    }
    this.updateLaser(dt)
    if (this.led && this.ledText.length > 17) {
      this.ledStart ??= t + 0.9
      this.led.redraw(Math.max(0, t - this.ledStart))
    }
  }
  updateLaser(dt) {
    this.shot = Math.max(0, this.shot - dt * 2.1)
    const on = this.shot > 0.001, s = Math.min(1, this.shot * 1.5)
    if (!on && !this.burn.visible) return
    const from = new THREE.Vector3(), to = this.hit ? this.group.worldToLocal(this.hit.clone()) : from
    this.beams.forEach((b, i) => {
      b.visible = this.flares[i].visible = on
      if (!on) return
      from.set(0, 0, 0.62)
      this.eyes[i].ball.localToWorld(from)
      this.group.worldToLocal(from)
      b.position.copy(from)
      b.lookAt(this.group.localToWorld(to.clone()))
      b.scale.set(s, s, from.distanceTo(to))
      for (const q of b.children) q.material.opacity = q.userData.o * s
      this.flares[i].position.copy(from)
      this.flares[i].scale.setScalar(2.6 * s)
      this.flares[i].material.opacity = s
    })
    this.burn.visible = on
    this.burn.position.copy(to)
    this.burn.scale.setScalar(3.4 * s)
    this.burn.material.opacity = s
  }
}
