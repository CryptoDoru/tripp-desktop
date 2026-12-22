import * as THREE from 'three'
import { asset } from '../asset.js'

/*
  Turns a small transparent PNG into a chunky 3D object.
  Every opaque pixel becomes a block. Bright pixels stand taller than dark ones,
  so the artwork reads as a relief when light rakes across it.
*/
const LEVELS = [0.55, 0.8, 1]

export function loadImage(src) {
  return new Promise((ok, no) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => no(new Error('Could not load ' + src))
    i.src = asset(src)
  })
}

export function emblemGeometry(img, depth = 0.16) {
  const w = img.naturalWidth, h = img.naturalHeight
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0)
  const d = g.getImageData(0, 0, w, h).data
  const s = 1 / Math.max(w, h)
  const H = new Float32Array(w * h)
  const col = new Float32Array(w * h * 3)
  const k = new THREE.Color()
  for (let i = 0; i < w * h; i++) {
    if (d[i * 4 + 3] < 128) continue
    const r = d[i * 4] / 255, gr = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255
    const l = r * 0.3 + gr * 0.59 + b * 0.11
    H[i] = (l < 0.24 ? LEVELS[0] : l < 0.6 ? LEVELS[1] : LEVELS[2]) * depth * 0.5
    k.setRGB(r, gr, b, THREE.SRGBColorSpace)
    col.set([k.r, k.g, k.b], i * 3)
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : H[y * w + x])
  const P = [], N = [], C = [], I = []
  const quad = (a, b, cc, dd, n, i, shade) => {
    const o = P.length / 3
    P.push(...a, ...b, ...cc, ...dd)
    for (let q = 0; q < 4; q++) {
      N.push(...n)
      C.push(col[i * 3] * shade, col[i * 3 + 1] * shade, col[i * 3 + 2] * shade)
    }
    I.push(o, o + 1, o + 2, o, o + 2, o + 3)
  }
  const X = (x) => (x - w / 2) * s, Y = (y) => (h / 2 - y) * s
  const same = (i, j) => H[i] === H[j] && Math.abs(col[i * 3] - col[j * 3]) + Math.abs(col[i * 3 + 1] - col[j * 3 + 1]) + Math.abs(col[i * 3 + 2] - col[j * 3 + 2]) < 0.02
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x, z = H[i]
      if (!z) continue
      // front and back caps, merged along the row
      if (x === 0 || !same(i, i - 1)) {
        let e = x + 1
        while (e < w && same(i, y * w + e)) e++
        quad([X(x), Y(y + 1), z], [X(e), Y(y + 1), z], [X(e), Y(y), z], [X(x), Y(y), z], [0, 0, 1], i, 1)
        quad([X(e), Y(y + 1), -z], [X(x), Y(y + 1), -z], [X(x), Y(y), -z], [X(e), Y(y), -z], [0, 0, -1], i, 1)
      }
      // walls wherever a neighbour is lower
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = at(x + dx, y + dy)
        if (n >= z) continue
        const x0 = X(dx > 0 ? x + 1 : x), y0 = Y(dy > 0 ? y + 1 : y)
        for (const [lo, hi] of n ? [[n, z], [-z, -n]] : [[-z, z]]) {
          if (dx) {
            const a = [x0, Y(y + 1)], b = [x0, Y(y)]
            if (dx > 0) quad([...a, hi], [...a, lo], [...b, lo], [...b, hi], [1, 0, 0], i, 0.8)
            else quad([...a, lo], [...a, hi], [...b, hi], [...b, lo], [-1, 0, 0], i, 0.8)
          } else {
            const a = [X(x), y0], b = [X(x + 1), y0]
            if (dy < 0) quad([...a, hi], [...b, hi], [...b, lo], [...a, lo], [0, 1, 0], i, 0.9)
            else quad([...a, lo], [...b, lo], [...b, hi], [...a, hi], [0, -1, 0], i, 0.62)
          }
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
  geo.setIndex(I)
  geo.userData.size = [w * s, h * s]
  return geo
}

export async function makeEmblem(src, size = 1.8) {
  const geo = emblemGeometry(await loadImage(src))
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.18, envMapIntensity: 0.55 }))
  const [w, h] = geo.userData.size
  // even out how big very wide and very tall emblems look
  const area = Math.sqrt(w * h)
  m.scale.setScalar(size * Math.min(1.35, Math.max(0.92, 0.78 / area)))
  m.castShadow = true
  m.receiveShadow = true
  const g = new THREE.Group()
  g.add(m)
  g.userData.w = w * m.scale.x
  g.userData.h = h * m.scale.x
  return g
}
