import * as THREE from 'three'
import { people, videos, mixes, merch, site } from './content.js'
import { asset, isPreview } from './asset.js'
import { Stage } from './world/stage.js'
import { Backdrop } from './world/backdrop.js'
import { Arm, Gadget } from './world/gadget.js'
import { makeEmblem } from './world/emblem.js'
import { Deck, Helix, makeMerch, makeTip, Monitor } from './world/tools.js'
import { clamp, damp, lerp, smooth, Spring, TAU } from './world/util.js'
import { Sound } from './sound.js'
import { icons } from './icons.js'

const $ = (s) => document.querySelector(s)
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props)
  n.append(...kids)
  return n
}
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const touch = matchMedia('(hover: none)').matches
const landing = location.hash // read before anything rewrites it
const HELIX_TIP = `Red is people, peach is work. ${touch ? 'Swipe sideways' : 'Drag'} to spin.`
const WATCH_TIP = touch ? 'Tap a screen to play it.' : 'Point at a screen. Click to play it.'

const SECTIONS = ['people', 'watch', 'mixes', 'merch', 'helix', 'tripp']
const LAST = SECTIONS.length - 1
const HELIX = 4, TRIPP = 5
const WORLDS = [0, 9, 10, 11, 14, 12]
const LED = ['Tripp too much', 'Now showing', 'On the decks', 'Merch', 'Double helix', 'On air']
const sectionEls = SECTIONS.map((id) => document.getElementById(id))
const navLinks = [...document.querySelectorAll('#bar nav a')]
const sound = new Sound()

/* ───────────────────────── page content ───────────────────────── */

const fill = (node, list) => node.replaceChildren(...list)
const time = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00')

fill($('#people-keys'), people.map((p) => el('li', {}, keyButton(p.name, () => openPerson(p.id), p.id))))
$('#mail').textContent = site.email
$('#mail').href = 'mailto:' + site.email
$('#gene').textContent = HELIX_TIP
$('#now-line').textContent = WATCH_TIP
const linkItems = () => site.links.map((l) => el('li', {}, el('a', { href: l.href, target: '_blank', rel: 'noopener', textContent: l.label })))
fill($('#links'), linkItems())
fill($('#menu-links'), linkItems())
navLinks.forEach((a, i) => a.insertAdjacentHTML('afterbegin', icons[SECTIONS[i]]))
fill($('#shelf'), merch.map((m) => el('li', {},
  el('h3', { textContent: m.name }),
  m.url
    ? el('a', { className: 'btn red', href: m.url, target: '_blank', rel: 'noopener', textContent: m.price ? `Buy, ${m.price}` : 'Buy' })
    : el('p', { textContent: 'Not on sale yet' }),
)))
const rows = mixes.map((m, i) => {
  const cell = m.file
    ? el('button', { type: 'button', onclick: () => toggleMix(i) }, el('b', { textContent: '\u25B6' }), el('span', { textContent: m.title }))
    : el('span', { textContent: m.title })
  const tr = el('tr', { className: m.file ? '' : 'empty' }, el('td', { textContent: i + 1 }), el('td', {}, cell), el('td', { textContent: m.date }), el('td', { textContent: m.length }), el('td', { textContent: m.note }))
  return tr
})
fill($('#rows'), rows)

function keyButton(label, open, key) {
  const b = el('button', { type: 'button', textContent: label, onclick: open })
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) setHover(key, 'keys') })
  b.addEventListener('blur', () => { if (hoverFrom === 'keys') setHover(null) })
  return b
}

/* ───────────────────────── 3D ───────────────────────── */

let stage, back, gadget, deck, helix
let ready = false
const arms = SECTIONS.map(() => [])
const armByKey = new Map()
const monitors = []
const picks = SECTIONS.map(() => [])
let bank = 0
let poses = [], focusPts = []

async function build() {
  stage = new Stage($('#tv'), { reduced })
  back = new Backdrop()
  gadget = new Gadget()
  stage.scene.add(back.mesh, gadget.group)

  let done = 0
  const total = people.length + 4 + merch.length
  const step = (x) => { const p = Math.round((++done / total) * 100); $('#pct').textContent = p + '%'; $('#blocks').style.setProperty('--p', p); return x }

  // people: each blade carries that artist's emblem, extruded from the original GIF art
  const kinds = ['blade', 'saw', 'opener', 'file']
  const half = Math.ceil(people.length / 2)
  const built = await Promise.all(people.map((p) => makeEmblem(p.emblem, 1.85).then(step)))
  built.forEach((emblem, i) => {
    const payload = new THREE.Group()
    const proxy = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(1.6, emblem.userData.w * 1.12), Math.max(1.6, emblem.userData.h * 1.12)), new THREE.MeshBasicMaterial({ visible: false }))
    proxy.userData.key = people[i].id
    payload.add(emblem, proxy)
    const side = i < half ? -1 : 1
    const arm = new Arm(gadget, { set: 0, side, kind: kinds[i % 4], z: ((i % 4) - 1.5) * 0.12, payload, delay: Math.abs(i - (people.length - 1) / 2) / people.length, key: people[i].id })
    Object.assign(arm, { emblem, ang: -i * 0.75, face: null, vel: 0 })
    arms[0].push(arm)
    armByKey.set(arm.key, arm)
    picks[0].push(proxy)
  })

  // watch: four monitors
  for (let i = 0; i < 4; i++) {
    const m = new Monitor(gadget.mat)
    const arm = new Arm(gadget, { set: 1, side: i % 2 ? 1 : -1, kind: i % 2 ? 'file' : 'blade', z: (i - 1.5) * 0.12, payload: m.group, delay: i * 0.16, key: null })
    arm.monitor = m
    monitors.push(m)
    arms[1].push(arm)
    picks[1].push(m.screen)
  }
  await setBank(0, step)

  // mixes: one turntable
  deck = new Deck(gadget.mat)
  const d = new Arm(gadget, { set: 2, side: -1, kind: 'file', z: 0, payload: deck.group, delay: 0, key: 'deck' })
  arms[2].push(d)
  armByKey.set('deck', d)
  const plate = new THREE.Mesh(new THREE.CircleGeometry(1.02, 48), new THREE.MeshBasicMaterial({ visible: false }))
  plate.userData.key = 'deck'
  deck.tilt.add(plate)
  picks[2].push(plate)

  // merch: on hooks
  const goods = await Promise.all(merch.map((m) => makeMerch(m, gadget.mat).then(step)))
  goods.forEach((g, i) => {
    const arm = new Arm(gadget, { set: 3, side: i === merch.length - 1 ? 1 : -1, kind: ['opener', 'saw', 'blade'][i % 3], z: (i - 1) * 0.14, payload: g.group, delay: i * 0.2, key: merch[i].id })
    Object.assign(arm, { goods: g, sway: new Spring(0, 26, 1.7) })
    const proxy = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.9), new THREE.MeshBasicMaterial({ visible: false }))
    proxy.position.y = -1.5
    proxy.userData.key = arm.key
    g.group.add(proxy)
    arms[3].push(arm)
    armByKey.set(arm.key, arm)
    picks[3].push(proxy)
  })

  // tripp: rabbit ears
  for (const side of [-1, 1]) {
    const tip = makeTip(gadget.mat)
    const arm = new Arm(gadget, { set: 4, side, kind: 'rod', z: side * 0.1, payload: tip, delay: 0, key: 'ear' + side })
    arm.tip = tip
    arms[TRIPP].push(arm)
  }

  await buildHelix(built)
  layout()
  // compile everything behind the loading screen so the first scroll doesn't hitch
  await stage.renderer.compileAsync(stage.scene, stage.camera).catch(() => {})
  ready = true
}

/** Everyone on one strand, everything on the other. Pointing at someone lights up what they are on. */
async function buildHelix(emblems) {
  const pickable = (w, h, key) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false }))
    m.position.z = 0.2
    m.userData.key = key
    picks[HELIX].push(m)
    return m
  }
  const a = people.map((p, i) => {
    const object = new THREE.Group(), e = emblems[i].clone()
    object.add(e, pickable(1.7, 1.7, p.id))
    return { key: p.id, object, tick: (dt, t, on) => { e.rotation.y = on ? damp(e.rotation.y, 0, 8, dt) : Math.sin(t * 0.9 + i) * 0.55 } }
  })
  const clips = videos.map((v) => {
    const m = new Monitor(gadget.mat)
    m.set(v)
    m.u.uOsdOn.value = 0
    m.group.scale.setScalar(1.25)
    const object = new THREE.Group()
    object.add(m.group, pickable(2.3, 1.4, v.id))
    return { key: v.id, object, tick: (dt, t, on) => { m.update(dt, reduced ? 1 : t, on, 0); m.setPlaying(cur === HELIX) } }
  })
  const goods = (await Promise.all(merch.map((m) => makeMerch(m, gadget.mat)))).map((g, i) => {
    const object = new THREE.Group()
    g.group.position.y = 1.05
    g.group.scale.setScalar(0.68)
    object.add(g.group, pickable(1.7, 2, merch[i].id))
    return { key: merch[i].id, object, tick: (dt, t, on) => g.tick.forEach((q) => q(dt, on)) }
  })
  // deal the work out so clips and merch alternate along the strand
  const b = []
  while (clips.length || goods.length) { if (clips.length) b.push(clips.shift()); if (goods.length) b.push(goods.shift()) }
  const linked = (key) => {
    const p = people.find((q) => q.id === key)
    return p ? p.videos : people.filter((q) => q.videos.includes(key)).map((q) => q.id)
  }
  helix = new Helix(gadget.mat, a, b, linked)
  gadget.group.add(helix.group)
  const all = [...people.map((p) => [p.name, () => openPerson(p.id), p.id]), ...videos.map((v) => [v.title, () => openVideo(v.id), v.id])]
  fill($('#helix-keys'), all.map((q) => el('li', {}, keyButton(...q))))
}

async function setBank(n, step = (x) => x) {
  const banks = Math.max(1, Math.ceil(videos.length / 4))
  bank = (n + banks) % banks
  const set = videos.slice(bank * 4, bank * 4 + 4)
  $('#banks').hidden = banks < 2
  $('#bank-no').textContent = `${bank + 1} of ${banks}`
  arms[1].forEach((a, i) => {
    if (a.key) armByKey.delete(a.key)
    a.key = set[i]?.id ?? null
    a.empty = !set[i]
    if (a.key) armByKey.set(a.key, a)
    a.monitor.screen.userData.key = a.key
  })
  fill($('#watch-keys'), set.map((v) => el('li', {}, keyButton(v.title, () => openVideo(v.id), v.id))))
  await Promise.all(monitors.map((m, i) => m.set(set[i]).then(step)))
}

/** World positions for everything, for the current window shape. */
function layout() {
  stage.resize(innerWidth, innerHeight)
  const { viewW: W, viewH: H, portrait } = stage
  const u = H / innerHeight // world units per pixel
  back.resize(innerWidth, innerHeight, portrait ? 2.5 : 3)
  const bar = (portrait ? 44 : 6) * u, foot = (portrait ? 52 : 46) * u
  const top = H / 2 - bar, bot = -H / 2 + foot
  const css = (y) => `${((H / 2 - y) / H) * 100}%`

  // 0 people
  const n = people.length
  if (portrait) {
    const cap = bot + 172 * u
    poses[0] = { x: 0, y: cap + 1.35, z: 0, s: 0.95, r: 0 }
    sectionEls[0].style.setProperty('--top', css(cap))
    const perCol = Math.ceil(n / 2), yTop = top - 1.35, yBot = poses[0].y + 2.9
    arms[0].forEach((a, i) => {
      const left = i < perCol, k = left ? i : n - 1 - i
      a.slot.set((left ? -1 : 1) * (W * 0.24 + (k % 2) * W * 0.03), lerp(yBot, yTop, perCol > 1 ? k / (perCol - 1) : 0) + (left ? 0 : -0.35), 0.5)
      a.size = Math.min(1.12, ((yTop - yBot) / Math.max(1, perCol - 1)) / 2.05)
    })
  } else {
    const cap = bot + Math.max(168 * u, 1.85)
    poses[0] = { x: 0, y: cap + 1.24, z: 0, s: 1, r: 0 }
    sectionEls[0].style.setProperty('--top', css(cap))
    const cy = poses[0].y + 0.25, rx = Math.min(W / 2 - 1.75, 6.9), ry = top - 1.15 - cy
    arms[0].forEach((a, i) => {
      const t = lerp(Math.PI + 0.04, -0.04, n > 1 ? i / (n - 1) : 0.5)
      a.slot.set(Math.cos(t) * rx, cy + Math.sin(t) * ry, 0.5)
      a.size = n > 9 ? 0.8 : 1
    })
  }

  // 1 watch
  const capW = 62 * u, mid = (top + bot + capW) / 2, room = top - bot - capW
  const BW = 2.07, BH = 1.26 // a monitor with its bezel, per unit of screen height
  if (portrait) {
    const gap = 1.42, h = Math.min((room - gap - 0.3) / 4 / BH, (W - 0.4) / BW)
    poses[1] = { x: 0, y: mid - 0.16, z: 0.5, s: 0.62, r: 0 }
    arms[1].forEach((a, i) => {
      const y = [1, 1, -1, -1][i] * (gap / 2 + (i % 3 === 0 ? 1.5 : 0.5) * h * BH) + mid
      a.slot.set(0, y, 0.3)
      a.size = h
      a.pull = { y: mid }
    })
  } else {
    const gap = 1.3, h = Math.min((room - gap - 0.15) / 2 / BH, (W - 1.2) / 2 / BW)
    poses[1] = { x: 0, y: mid - 0.16, z: 0.5, s: 0.7, r: 0 }
    arms[1].forEach((a, i) => {
      a.slot.set((i % 2 ? 1 : -1) * ((h * BW) / 2 + 0.14), mid + (i < 2 ? 1 : -1) * (gap + h * BH) / 2, 0.3)
      a.size = h
      a.pull = { y: mid }
    })
  }
  sectionEls[1].style.setProperty('--top', `calc(100% - var(--foot) - 50px)`)

  // 2 mixes
  const rec = arms[2][0]
  if (portrait) {
    const sheetH = 372 * u, y0 = bot + sheetH + 0.3
    poses[2] = { x: 0, y: y0 + 0.75, z: 0, s: 0.72, r: 0 }
    rec.size = Math.min((top - y0 - 2.2) / 2.1, W * 0.4)
    rec.slot.set(-0.2, y0 + 2.0 + rec.size, 0.2)
    sectionEls[2].style.setProperty('--top', css(y0))
  } else {
    poses[2] = { x: -W * 0.26, y: bot + 1.05, z: 0, s: 0.8, r: 0 }
    rec.size = Math.min((top - bot - 3.0) / 2.05, W * 0.18)
    rec.slot.set(-W * 0.27, bot + 2.55 + rec.size * 0.98, 0.2)
  }

  // 3 merch
  const xs = merch.map((_, i) => (merch.length > 1 ? i / (merch.length - 1) - 0.5 : 0))
  if (portrait) {
    const lab = bot + 104 * u
    poses[3] = { x: 0, y: top - 1.35, z: 0, s: 0.74, r: 0 }
    const h0 = poses[3].y - 1.0, room = h0 - lab
    arms[3].forEach((a, i) => {
      const first = i === 0
      a.size = first ? Math.min(1.55, room / 5) : 1.0
      a.slot.set(first ? 0 : xs[i] === 0 ? -W * 0.25 : W * 0.25, first ? h0 : h0 - a.size - 3.9, first ? 0.4 : 1)
    })
    sectionEls[3].style.setProperty('--top', css(lab))
    ;[...$('#shelf').children].forEach((li, i) => li.style.setProperty('--x', `${50 + xs[i] * 64}%`))
  } else {
    const lab = bot + 112 * u
    poses[3] = { x: 0, y: top - 1.35, z: 0, s: 0.8, r: 0 }
    const hook = poses[3].y - 1.05
    arms[3].forEach((a, i) => {
      a.size = Math.min(1.75, (hook - lab - 0.1) / 2.85)
      a.slot.set(xs[i] * Math.min(W * 0.62, 10.5), hook, 0.5)
    })
    sectionEls[3].style.setProperty('--top', css(lab))
    ;[...$('#shelf').children].forEach((li, i) => li.style.setProperty('--x', `${50 + (arms[3][i].slot.x / W) * 100}%`))
  }

  // 4 helix
  const capH = (portrait ? 84 : 62) * u
  if (portrait) {
    poses[HELIX] = { x: 0, y: bot + capH + 0.95, z: 1.5, s: 0.62, r: 0 }
    const y1 = poses[HELIX].y + 1.1, len = top - y1 - 1.6
    helix.shape(len, W * 0.23, true, Math.min(0.92, len / helix.N / 1.35))
    helix.group.position.set(0, y1 + len / 2 + 0.7, 0)
  } else {
    poses[HELIX] = { x: 0, y: (bot + capH + 0.56) * (1 - 2 / stage.dist), z: 2, s: 0.55, r: 0 }
    const y1 = poses[HELIX].y + 0.7, room = top - y1
    helix.shape(W * 0.8, room * 0.3, false, Math.min(1.05, W / 15.5))
    helix.group.position.set(0, y1 + room / 2, 0)
  }

  sectionEls[HELIX].style.setProperty('--top', portrait ? 'calc(100% - var(--foot) - 72px)' : 'calc(100% - var(--foot) - 50px)')

  // 5 tripp
  if (portrait) {
    const card = bot + $('#card').offsetHeight * u + 0.2
    const s = clamp((top - card) / 5.2, 0.4, 0.95)
    poses[TRIPP] = { x: 0, y: card + 1.0 * s, z: 0, s, r: 0 }
    arms[TRIPP].forEach((a) => { a.slot.set(a.side * 3.0 * s, Math.min(top - 0.3, poses[TRIPP].y + 3.6 * s), 0); a.size = s })
  } else {
    poses[TRIPP] = { x: W * 0.27, y: bot + 2.1, z: 0, s: 0.95, r: 0.04 }
    arms[TRIPP].forEach((a) => { a.slot.set(poses[TRIPP].x + a.side * 2.5, top - 1.3, 0); a.size = 1 })
  }

  focusPts = [
    [poses[0].x, poses[0].y], [0, 0], [rec.slot.x, rec.slot.y], [0, 0], [0, 0], [poses[TRIPP].x, top - 1.3],
  ].map(([x, y]) => new THREE.Vector2(x / H, y / H))
  gadget.focusSpot.set(portrait ? 0 : -W * 0.235, portrait ? H * 0.21 : -0.1, 3)
  gadget.focusScale = portrait ? 1.75 : 2.35
}

/* ───────────────────────── state ───────────────────────── */

let cur = 0 // section we are on
let scroll = 0 // smoothed section position
let hover = null // key of whatever is being pointed at
let hoverFrom = null
let person = null, video = null, videoShown = false
const ptr = new THREE.Vector2(0, 0.1) // -1..1
const soft = new THREE.Vector2()
let ptrAt = -99, now = 0, idleSince = 0

const hoverAt = { x: 0, y: 0 }
function setHover(key, from = 'pointer') {
  if (key && from === 'pointer') { hoverAt.x = ((ptr.x + 1) / 2) * innerWidth; hoverAt.y = ((1 - ptr.y) / 2) * innerHeight }
  if (key === hover) { if (key) hoverFrom = from; return }
  hover = key
  hoverFrom = key ? from : null
  const p = cur === 0 && people.find((q) => q.id === key)
  if (cur === 0) {
    $('#hello').hidden = Boolean(p)
    $('#who').hidden = !p
    if (p) {
      $('#who-name').textContent = p.name
      const what = touch ? (from === 'pointer' ? 'Tap again to open.' : 'Tap anyone to change channel.') : 'Click to open.'
      const info = [p.role, p.years].filter(Boolean).join(', ')
      $('#who-role').textContent = (info ? info + '. ' : '') + what
    }
  }
  if (cur === HELIX) {
    const q = people.find((x) => x.id === key), w = videos.find((x) => x.id === key), m = merch.find((x) => x.id === key)
    $('#gene').textContent = q ? q.name + (q.videos.length ? ', on ' + q.videos.map((id) => videos.find((x) => x.id === id)?.title).join(' and ') : '') : w ? w.title + ', ' + w.year : m ? m.name : HELIX_TIP
  }
  const v = cur === 1 && videos.find((q) => q.id === key)
  if (cur === 1) $('#now-line').textContent = v ? v.credit : WATCH_TIP
  if (key && from !== 'auto') sound.play('channel')
  tune()
}

/** Pick the background and the LED sign from whatever is going on. */
function tune() {
  if (!ready) return
  let id = WORLDS[cur], tex, say = LED[cur]
  const p = person ?? ((cur === 0 || cur === HELIX) && people.find((q) => q.id === hover))
  const v = video ?? ((cur === 1 || cur === HELIX) && videos.find((q) => q.id === hover))
  if (p) { id = p.world; say = p.name }
  else if (v) {
    tex = armByKey.get(v.id)?.monitor?.u.uTex.value
    if (tex) id = 13
    say = v.title
  } else if (cur === 2 && sound.playing) say = mixes[sound.track].title
  else if (cur === 3 || cur === HELIX) say = merch.find((m) => m.id === hover)?.name ?? say
  if (back.to(id, tex)) stage.kick(0.62)
  gadget.say(say)
}

/* ───────────────────────── people channel ───────────────────────── */

const channel = $('#channel'), theater = $('#theater')

function openPerson(id) {
  const p = people.find((q) => q.id === id)
  if (!p) return
  person = p
  const a = armByKey.get(id)
  if (a) a.face = null
  $('#ch-url').textContent = 'tripp://peoples/' + p.id
  const vids = p.videos.map((v) => videos.find((q) => q.id === v)).filter(Boolean)
  const i = people.indexOf(p), near = (d) => people[(i + d + people.length) % people.length]
  const crawl = `${p.name} \u2605 ${[p.role, p.years, ...p.did].filter(Boolean).join(' \u2605 ') || 'Creative partners / peoples'} \u2605 `
  const page = el('div', { className: `page page-${p.id}` },
    el('h2', { id: 'ch-name', textContent: p.name }),
    el('img', { className: 'gif', src: asset(p.gif), alt: `${p.name}'s emblem, spinning` }),
    el('div', { className: 'crawl', ariaHidden: 'true' }, el('span', { textContent: crawl.repeat(8) })))
  if (p.role || p.years) page.append(el('p', { className: 'role', textContent: [p.role, p.years].filter(Boolean).join(', ') }))
  if (p.did.length) page.append(el('ul', { className: 'did' }, ...p.did.map((d) => el('li', {}, el('img', { src: asset(p.emblem), alt: '' }), d))))
  page.append(el('div', { className: 'rule' }))
  for (const v of vids) page.append(el('button', { type: 'button', className: 'clip', onclick: () => openVideo(v.id) },
    el('img', { src: asset(v.poster), alt: '', width: 1024, height: 576 }), el('span', { className: 'btn', textContent: 'Play \u25B6' }), el('span', { textContent: v.title })))
  for (const q of p.images) page.append(el('figure', {}, el('img', { src: asset(q.src), alt: q.alt }), el('figcaption', { textContent: q.caption })))
  if (!vids.length && !p.images.length) page.append(el('div', { className: 'soon' }, el('b', { textContent: 'Under construction' }), 'Please stand by. More from this page soon.'))
  if (p.links.length) page.append(el('p', {}, ...p.links.map((l) => el('a', { href: l.href, target: '_blank', rel: 'noopener', textContent: l.label }))))
  page.append(el('div', { className: 'ring' }, el('p', { textContent: "This page is in Tripp's webring" }),
    el('button', { type: 'button', className: 'btn', textContent: '\u25C0 ' + near(-1).name, onclick: () => stepPerson(-1) }),
    el('button', { type: 'button', className: 'btn', textContent: near(1).name + ' \u25B6', onclick: () => stepPerson(1) })))
  const n = visits(p.id)
  page.append(el('p', { className: 'count', textContent: n > 1 ? `You have been here ${n} times.` : 'Your first time on this page.' }))
  fill($('#ch-page'), [page])
  $('#ch-page').scrollTop = 0
  if (!channel.open) channel.showModal()
  sound.play('open')
  history.replaceState(null, '', '#' + id)
  tune()
}
function visits(id) {
  try {
    const n = Number(localStorage.getItem('seen-' + id) || 0) + 1
    localStorage.setItem('seen-' + id, n)
    return n
  } catch { return 1 }
}
function stepPerson(d) {
  const i = people.indexOf(person)
  openPerson(people[(i + d + people.length) % people.length].id)
}
channel.addEventListener('close', () => {
  if (!person || channel.open) return
  person = null
  idleSince = now
  setHover(null)
  history.replaceState(null, '', '#' + SECTIONS[cur])
  tune()
})
$('#ch-close').onclick = () => channel.close()
$('#ch-prev').onclick = () => stepPerson(-1)
$('#ch-next').onclick = () => stepPerson(1)

/* ───────────────────────── theater ───────────────────────── */

let showTimer = 0
function openVideo(id) {
  const v = videos.find((q) => q.id === id)
  if (!v) return
  video = v
  sound.pause()
  syncMix()
  sound.play('open')
  const fly = ready && !reduced && cur === 1 && armByKey.has(id) && !theater.open
  if (ready) tune()
  clearTimeout(showTimer)
  // the monitor flies up to fill the window, then hands over to the real player
  showTimer = setTimeout(() => showVideo(v), fly ? 430 : 0)
}
function showVideo(v) {
  $('#th-title').textContent = v.title
  $('#th-credit').textContent = [v.credit, v.year].filter(Boolean).join(' ')
  const yt = v.youtube && `https://www.youtube.com/watch?v=${v.youtube}`
  $('#th-yt').hidden = !yt
  if (yt) $('#th-yt').href = yt
  let player
  if (v.file) player = el('video', { src: asset(v.file), poster: asset(v.poster), controls: true, autoplay: true, playsInline: true })
  else if (isPreview()) {
    player = el('div', { className: 'away' }, el('img', { src: asset(v.poster), alt: '' }),
      el('p', {}, 'On the real site this plays right here. This private preview page blocks YouTube.', el('a', { href: yt, target: '_blank', rel: 'noopener', textContent: 'Watch on YouTube' })))
  } else {
    player = el('iframe', { src: `https://www.youtube-nocookie.com/embed/${v.youtube}?autoplay=1&rel=0&playsinline=1`, title: v.title, allow: 'autoplay; fullscreen; encrypted-media; picture-in-picture', allowFullscreen: true })
    player.referrerPolicy = 'strict-origin-when-cross-origin'
  }
  fill($('#th-frame'), [player])
  if (!theater.open) theater.showModal()
  $('#th-close').focus({ preventScroll: true }) // not the player, or Escape would go to YouTube
  videoShown = true
}
theater.addEventListener('close', () => {
  if (theater.open) return
  $('#th-frame').replaceChildren()
  video = null
  videoShown = false
  if (!person) setHover(null)
  tune()
})
const stepVideo = (d) => { const i = videos.indexOf(video); video = videos[(i + d + videos.length) % videos.length]; showVideo(video) }
$('#th-close').onclick = () => theater.close()
$('#th-prev').onclick = () => stepVideo(-1)
$('#th-next').onclick = () => stepVideo(1)
$('#bank-prev').onclick = () => { stage.kick(1); setBank(bank - 1) }
$('#bank-next').onclick = () => { stage.kick(1); setBank(bank + 1) }

/* ───────────────────────── mixes ───────────────────────── */

const seek = $('#seek')
async function toggleMix(i) {
  if (i === sound.track && sound.playing) sound.pause()
  else {
    if (i !== sound.track) deck?.label.redraw(mixes[i].title)
    try { await sound.load(i, mixes[i]) } catch (e) {
      $('#formula').textContent = '=ERROR("could not play this file")'
      console.warn(e)
      return
    }
  }
  syncMix()
}
function syncMix() {
  rows.forEach((tr, i) => {
    const on = i === sound.track
    tr.classList.toggle('sel', on)
    const b = tr.querySelector('b')
    if (b) b.textContent = on && sound.playing ? '\u275A\u275A' : '\u25B6'
  })
  const m = mixes[sound.track]
  $('#formula').textContent = m ? `=${sound.playing ? 'PLAY' : 'PAUSE'}("${m.title}")` : '=PICK("a mix")'
  seek.disabled = !m
  if (deck) deck.playing = sound.playing
  tune()
}
sound.el.addEventListener('ended', syncMix)
seek.oninput = () => { if (sound.el.duration) sound.el.currentTime = (seek.value / 1000) * sound.el.duration }
sound.onbeat = () => { if (!reduced && cur === 2) gadget.bounce.d -= 2.6 }

/* ───────────────────────── pointer ───────────────────────── */

const ray = new THREE.Raycaster()
let down = null
const overUI = (t) => t instanceof Element && t.closest('a, button, input, .win, #theater, #bar')

function pick() {
  ray.setFromCamera(ptr, stage.camera)
  const list = person ? [] : picks[cur]
  const hit = ray.intersectObjects(list, false).filter((h) => h.object.userData.key)[0]
  return hit?.object.userData.key ?? null
}
/** Where the pointer lands on the record, as an angle. */
function platterAngle() {
  const c = new THREE.Vector3()
  deck.disc.getWorldPosition(c).project(stage.camera)
  return Math.atan2((ptr.y - c.y) / 1, (ptr.x - c.x) * stage.aspect)
}
addEventListener('pointermove', (e) => {
  ptr.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  ptrAt = now
  if (!ready) return
  if (down) {
    down.moved = Math.max(down.moved, Math.hypot(e.clientX - down.x, e.clientY - down.y))
    if (down.kind === 'deck') {
      const a = platterAngle()
      let d = a - down.a
      if (d > Math.PI) d -= TAU
      if (d < -Math.PI) d += TAU
      down.a = a
      deck.disc.rotation.z += d
      sound.scratch(d, (e.timeStamp - down.t) / 1000)
      down.t = e.timeStamp
    } else if (down.kind === 'helix') {
      const d = stage.portrait ? e.clientX - down.lx : e.clientY - down.ly
      const dx = (e.clientX - down.lx) * (stage.portrait ? 0 : 0.5)
      const w = (d + dx) * 0.011
      helix.phase += w
      helix.vel = damp(helix.vel, w * 40, 20, 0.016)
      down.lx = e.clientX
      down.ly = e.clientY
    } else if (down.kind === 'emblem') {
      const a = armByKey.get(person.id)
      a.vel = (e.clientX - down.lx) * 0.55
      a.ang += (e.clientX - down.lx) * 0.011
      a.face = 'free'
      down.lx = e.clientX
    }
  }
  if (e.pointerType === 'mouse' && !person && !video && !down) {
    const k = overUI(e.target) ? null : pick()
    if (k || hoverFrom !== 'auto') setHover(k)
    if (k || hoverFrom !== 'auto') idleSince = now
  }
  document.body.classList.toggle('point', Boolean(hover && hoverFrom === 'pointer') && !overUI(e.target))
}, { passive: true })

addEventListener('pointerdown', (e) => {
  if (!ready || e.button) return
  ptr.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  ptrAt = now
  if (overUI(e.target)) return
  const base = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: 0, t: e.timeStamp }
  if (person) down = { ...base, kind: 'emblem' }
  else if (cur === 2 && pick() === 'deck') {
    down = { ...base, kind: 'deck', a: platterAngle() }
    deck.held = true
    document.body.classList.add('grab')
  } else if (cur === HELIX) {
    down = { ...base, kind: 'helix' }
    helix.held = true
  } else down = { ...base, kind: 'tap' }
})
addEventListener('touchmove', (e) => { if (down && (down.kind === 'deck' || down.kind === 'emblem')) e.preventDefault() }, { passive: false })
const release = () => {
  if (deck) deck.held = helix.held = false
  sound.endScratch()
  document.body.classList.remove('grab')
  down = null
}
addEventListener('pointercancel', release)
addEventListener('pointerup', (e) => {
  if (!down) return
  const d = down
  release()
  if (d.moved > 8) return
  if (d.kind === 'emblem') {
    // a plain click off the panel closes the channel
    if (e.target === channel) channel.close()
    return
  }
  if (d.kind === 'deck') {
    const first = mixes.findIndex((m) => m.file)
    return void toggleMix(sound.track < 0 ? first : sound.track)
  }
  // trust what the caption already says is under the finger, even if it drifted since
  const same = hover && hoverFrom === 'pointer' && Math.hypot(e.clientX - hoverAt.x, e.clientY - hoverAt.y) < 24
  const k = same ? hover : pick()
  idleSince = now
  if (cur === 0 && k) {
    if (e.pointerType !== 'mouse' && (hover !== k || hoverFrom === 'auto')) return setHover(k)
    return openPerson(k)
  }
  if (cur === HELIX && k) {
    if (e.pointerType !== 'mouse' && hover !== k) return setHover(k)
    if (people.some((p) => p.id === k)) return openPerson(k)
    if (videos.some((v) => v.id === k)) return openVideo(k)
    return go(3)
  }
  if (cur === 1 && k) return openVideo(k)
  if (cur === 3 && k) {
    armByKey.get(k).sway.d += 5
    setHover(k)
    const m = merch.find((q) => q.id === k)
    if (m.url) open(m.url, '_blank', 'noopener')
    return
  }
  // nothing there: he shoots it
  ray.setFromCamera(ptr, stage.camera)
  const at = ray.ray.at((stage.dist + 1.5) / -ray.ray.direction.z, new THREE.Vector3())
  gadget.fire(at)
  stage.kick(0.5)
  sound.play('laser')
})

/* ───────────────────────── moving between sections ───────────────────────── */

const go = (i, quick) => {
  if (root.classList.contains('flat')) return sectionEls[i].scrollIntoView()
  scrollTo({ top: i * innerHeight, behavior: reduced || quick ? 'instant' : 'smooth' })
}
function enter(i) {
  if (i === cur && navLinks[i].hasAttribute('aria-current')) return
  setHover(null)
  cur = i
  navLinks.forEach((a, k) => (k === i ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')))
  if (!person) history.replaceState(null, '', '#' + SECTIONS[i])
  if (ready) {
    stage.kick(0.8)
    sound.play('blades')
    if (i === 3) arms[3].forEach((a, k) => (a.sway.d += 2.4 * (k % 2 ? -1 : 1)))
  }
  idleSince = now
  tune()
}
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"]')
  if (!a) return
  const i = SECTIONS.indexOf(a.hash.slice(1))
  if (i < 0) return
  e.preventDefault()
  go(i)
})
addEventListener('scroll', () => {
  if (!root.classList.contains('flat')) enter(clamp(Math.round(scrollY / innerHeight), 0, LAST))
}, { passive: true })
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return
  if (theater.open || channel.open) {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
    if (d && !e.target.closest?.('video')) theater.open ? stepVideo(d) : stepPerson(d)
    return
  }
  const jump = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key]
  if (jump) { e.preventDefault(); go(clamp(cur + jump, 0, LAST)) }
  if (/^[1-6]$/.test(e.key)) go(+e.key - 1)
})
function route(hash = location.hash) {
  const h = decodeURIComponent(hash.slice(1))
  const i = SECTIONS.indexOf(h)
  if (i >= 0) return go(i, true)
  if (people.some((p) => p.id === h)) return openPerson(h)
  if (videos.some((v) => v.id === h)) { go(1, true); openVideo(h) }
}
addEventListener('hashchange', () => route())

$('#fx').onclick = (e) => {
  sound.fx = !sound.fx
  e.currentTarget.setAttribute('aria-pressed', sound.fx)
  e.currentTarget.textContent = sound.fx ? 'Sound on' : 'Sound off'
  sound.play('channel')
}
// start menu, shut down, and windows you can drag by the title bar
const menu = $('#menu'), start = $('#start')
const showMenu = (on) => { menu.hidden = !on; start.setAttribute('aria-expanded', on) }
start.onclick = () => showMenu(menu.hidden)
addEventListener('pointerdown', (e) => { if (!menu.hidden && !e.target.closest?.('#menu, #start')) showMenu(false) })
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { showMenu(false); start.focus() } })
$('#shutdown').onclick = () => { showMenu(false); sound.pause(); syncMix(); root.classList.add('bye'); $('#off').hidden = false; $('#off').focus() }
$('#off').onclick = () => { root.classList.remove('bye'); $('#off').hidden = true; stage?.kick(1); start.focus() }
for (const bar of document.querySelectorAll('.win .tb')) {
  const w = bar.closest('.win')
  let x = 0, y = 0, from = null
  bar.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || e.button) return
    from = [e.clientX - x, e.clientY - y]
    bar.setPointerCapture(e.pointerId)
  })
  bar.addEventListener('pointermove', (e) => {
    if (!from) return
    x = clamp(e.clientX - from[0], -innerWidth * 0.8, innerWidth * 0.8)
    y = clamp(e.clientY - from[1], -innerHeight * 0.7, innerHeight * 0.7)
    w.style.transform = `translate(${x}px, ${y}px)`
  })
  for (const n of ['pointerup', 'pointercancel']) bar.addEventListener(n, () => (from = null))
  addEventListener('resize', () => { x = y = 0; w.style.transform = '' })
}

const tick = () => { $('#clock').textContent = new Date().toLocaleTimeString('en-GB', { hour12: false }) }
tick()
setInterval(tick, 1000)

/* ───────────────────────── frame ───────────────────────── */

const look = new THREE.Vector3()
let last = 0
function frame(ms) {
  requestAnimationFrame(frame)
  const dt = Math.min((ms - last) / 1000, 0.05)
  last = ms
  if (document.hidden || videoShown) return
  now += dt
  stage.watch(dt)
  sound.update(dt)
  update(dt, now)
  stage.render(dt, now, back)
}

function update(dt, t) {
  const calm = reduced ? 0 : 1
  scroll = reduced ? Math.round(scrollY / innerHeight) : damp(scroll, clamp(scrollY / innerHeight, 0, LAST), 10, dt)
  soft.lerp(ptr, 1 - Math.exp(-6 * dt))

  // attract mode: left alone on the first screen, it flips through the channels by itself
  if (cur === 0 && !person && calm && hoverFrom !== 'pointer' && hoverFrom !== 'keys') {
    const wait = t - idleSince
    if (wait > (hoverFrom === 'auto' ? 3.6 : 4.5)) {
      autoAt = (autoAt + 1) % (people.length + 1)
      setHover(autoAt === people.length ? null : people[autoAt].id, 'auto')
      idleSince = t
    }
  }

  // knife pose
  const i = Math.min(LAST - 1, Math.floor(scroll)), f = scroll - i, k = smooth(0.12, 0.88, f)
  const A = poses[i], B = poses[i + 1], pose = {}
  for (const q of ['x', 'y', 'z', 's', 'r']) pose[q] = lerp(A[q], B[q], k)
  const roll = calm * k * TAU

  // look at the pointer, or at whatever is lit up
  const target = armByKey.get(person?.id ?? video?.id ?? hover)
  if (target && (hoverFrom !== 'pointer' || t - ptrAt > 3)) look.copy(target.payload.position).add({ x: 0, y: 0, z: 4 })
  else if (t - ptrAt < 5) look.set((soft.x * stage.viewW) / 2, (soft.y * stage.viewH) / 2, 5)
  else look.set(Math.sin(t * 0.6) * 5, Math.cos(t * 0.43) * 3, 7)
  gadget.mood = cur === 2 && sound.playing ? 0.42 : 0.04
  gadget.update(dt, t, { pose, roll, lookAt: look, ptr: soft, away: Boolean(person), reduced })

  // tools
  for (let s = 0; s <= LAST; s++) {
    let amount = 1 - smooth(0.1, 0.46, Math.abs(scroll - s))
    const o = amount
    sectionEls[s].style.setProperty('--o', reduced ? (s === Math.round(scroll) ? 1 : 0) : smooth(0.35, 0.95, o).toFixed(3))
    sectionEls[s].classList.toggle('shut', o < 0.3)
    if (person) amount = 0
    if (s === HELIX) helix.update(dt, t, amount, cur === HELIX ? hover : null, reduced)
    const lit = s === cur && hover
    arms[s].forEach((a, n) => {
      const mine = Boolean(a.key) && (a.key === person?.id || a.key === video?.id)
      a.hot = lit && a.key === hover && !person
      a.update(reduced ? 1 : dt, a.empty ? 0 : amount, mine, lit && !a.hot && s < 2 ? 1 : 0)
      if (!a.payload.visible) return
      if (a.emblem) spinEmblem(a, dt, t, mine)
      if (a.monitor) {
        const big = (stage.viewH / 1.2) * Math.max(1, stage.aspect / (16 / 9)) * 1.08
        if (mine) { a.focusScale = big / a.size; gadget.focusSpot.set(0, 0, 3) }
        a.monitor.u.uOsdOn.value = damp(a.monitor.u.uOsdOn.value, mine ? 0 : 1, 9, dt)
        a.monitor.setPlaying(o > 0.5)
        a.monitor.update(dt, reduced ? 1 : t, Boolean(a.hot) || mine, lit && !a.hot ? 1 : 0)
        const out = 1 - a.focus
        a.payload.rotation.set((n < 2 ? 0.05 : -0.05) * out - soft.y * 0.05 * a.hover.v, (n % 2 ? -0.1 : 0.1) * out * (1 - a.hover.v) * (stage.portrait ? 0 : 1) + soft.x * 0.07 * a.hover.v, 0)
      }
      if (a.goods) {
        const w = a.sway.to(a.hot ? soft.x * 0.06 : 0, dt)
        a.goods.hang.rotation.z = calm * (w + Math.sin(t * 1.1 + n * 2) * 0.03)
        a.goods.hang.rotation.y = damp(a.goods.hang.rotation.y, a.hot ? soft.x * 0.9 : Math.sin(t * 0.7 + n) * 0.22 * calm, 5, dt)
        a.goods.tick.forEach((q) => q(dt * calm, a.hot))
      }
      if (a.tip) a.tip.userData.ball.material.emissiveIntensity = 0.5 + 3 * Math.max(0, Math.sin(t * 5 * calm + n * Math.PI)) ** 4
    })
  }
  if (!video && gadget.focusSpot.x === 0 && !stage.portrait && person) gadget.focusSpot.set(-stage.viewW * 0.235, -0.1, 3)
  deck.update(dt * (calm || 0.001), sound.progress, sound.beat)
  if (cur === 2 && sound.el.duration) {
    if (document.activeElement !== seek || !down) seek.value = sound.progress * 1000
    seek.style.setProperty('--p', sound.progress)
    $('#pos').textContent = time(sound.el.currentTime)
  }

  // background
  back.update(dt, reduced ? 1 : t)
  back.u.uBeat.value = sound.beat
  back.u.uPtr.value.set(soft.x * stage.aspect * 0.5, soft.y * 0.5)
  const fp = person ? focusTmp.set(gadget.focusSpot.x / stage.viewH, gadget.focusSpot.y / stage.viewH) : focusPts[cur]
  back.u.uFocus.value.lerp(fp, 1 - Math.exp(-7 * dt))
}
const focusTmp = new THREE.Vector2()
let autoAt = -1

/** Emblems turn forever like the old GIFs. Point at one and it whips round to face you. */
function spinEmblem(a, dt, t, mine) {
  const front = (x) => Math.round(x / TAU) * TAU
  if (a.face === 'free') {
    a.ang += a.vel * dt
    a.vel = damp(a.vel, 0.9, 1.4, dt)
  } else if (a.hot || mine) {
    a.face ??= front(a.ang) + (mine ? TAU : a.ang > front(a.ang) + 0.4 ? TAU : 0)
    a.ang = damp(a.ang, a.face, 7, dt)
  } else {
    a.face = null
    if (!reduced) a.ang += dt * 0.95
    else a.ang = 0
  }
  if (!mine && a.face === 'free') a.face = null
  const lean = a.hot || mine ? 1 : 0
  a.lean = damp(a.lean ?? 0, lean, 8, dt)
  a.emblem.rotation.set(-soft.y * 0.35 * a.lean + (reduced ? 0 : Math.sin(t * 1.1 + a.ang) * 0.03), a.ang + soft.x * 0.5 * a.lean, 0)
}

/* ───────────────────────── go ───────────────────────── */

let lastW = 0
addEventListener('resize', () => {
  if (!ready) return
  // phones fire resize when the address bar hides. Only re-place things when the shape really changed
  const w = innerWidth
  layout()
  if (w !== lastW) go(cur, true)
  lastW = w
})

const flat = (e) => {
  console.warn('3D is unavailable, showing the plain page.', e)
  root.classList.add('flat', 'on')
  $('#now-line').textContent = 'Pick a video to play it.'
  fill($('#watch-keys'), videos.map((v) => el('li', {}, el('button', { type: 'button', textContent: v.title, onclick: () => openVideo(v.id) }))))
}
try {
  await Promise.all([build(), document.fonts.ready])
  lastW = innerWidth
  root.classList.add('on')
  scroll = clamp(Math.round(scrollY / innerHeight), 0, LAST)
  enter(scroll)
  tune()
  route(landing)
  requestAnimationFrame((ms) => { last = ms; frame(ms) })
} catch (e) {
  flat(e)
}

if (import.meta.env.DEV) window.__tripp = { sound, get stage() { return stage }, get gadget() { return gadget }, get back() { return back }, setHover, openPerson, openVideo, go, arms, update, deck: () => deck, freeze(t, n = 90) { for (let i = 0; i < n; i++) update(1 / 30, t + i / 30); stage.glitch = 0; stage.render(0.001, t, back) }, get helix() { return helix } }
