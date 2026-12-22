import * as THREE from 'three'
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))
export const TAU = Math.PI * 2

/** Underdamped spring: tools snap open with a little overshoot, like a real blade hitting its stop. */
export class Spring {
  constructor(v = 0, k = 130, c = 15) { this.v = v; this.d = 0; this.k = k; this.c = c }
  to(target, dt) {
    let left = Math.min(dt, 0.1)
    while (left > 0) {
      const h = Math.min(left, 1 / 120)
      this.d += (this.k * (target - this.v) - this.c * this.d) * h
      this.v += this.d * h
      left -= h
    }
    return this.v
  }
}

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  t.redraw = (...a) => { draw(c.getContext('2d'), w, h, ...a); t.needsUpdate = true }
  t.redraw()
  document.fonts?.ready.then(() => t.redraw())
  return t
}

export function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y).lineTo(x + w - r, y).absarc(x + w - r, y + r, r, -Math.PI / 2, 0).lineTo(x + w, y + h - r).absarc(x + w - r, y + h - r, r, 0, Math.PI / 2)
  s.lineTo(x + r, y + h).absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI).lineTo(x, y + r).absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5)
  return s
}
export const extrude = (shape, depth, bevel = 0, seg = 3, curve = 24) => {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: seg, curveSegments: curve })
  g.translate(0, 0, -depth / 2)
  return g
}
