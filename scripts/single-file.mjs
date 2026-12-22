// Packs the built site into one HTML file (dist-preview/index.html) for sharing a quick preview.
// Real hosting should use the normal build in /dist.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, relative } from 'node:path'

const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.gif': 'image/gif', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.woff': 'font/woff', '.woff2': 'font/woff2' }
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
const files = Object.fromEntries(walk('public').filter((p) => TYPES[extname(p)]).map((p) =>
  [relative('public', p).replaceAll('\\', '/'), `data:${TYPES[extname(p)]};base64,${readFileSync(p).toString('base64')}`]))

let html = readFileSync('dist/index.html', 'utf8')
const read = (re) => { const m = html.match(re); return [m[0], readFileSync(join('dist', m[1]), 'utf8')] }
let [link, css] = read(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)">/)
const [script, js] = read(/<script type="module"[^>]*src="\.\/([^"]+)"><\/script>/)
css = css.replace(/url\((["']?)(?:\.\.?\/)*(fonts\/[^"')]+)\1\)/g, (_, q, p) => `url(${files[p]})`)
const used = Object.fromEntries(Object.entries(files).filter(([p]) => !p.startsWith('fonts/')))
html = html.replace(link, () => `<style>${css}</style>`).replace(script, '')
  .replace(/(src|href)="\.\/([^"]+)"/g, (m, a, p) => (files[p] ? `${a}="${files[p]}"` : m))
  .replace('</body>', () => `<script>globalThis.__ASSETS=${JSON.stringify(used)}</script>\n<script type="module">${js.replaceAll('</script', '<\\/script')}</script>\n</body>`)
mkdirSync('dist-preview', { recursive: true })
writeFileSync('dist-preview/index.html', html)
console.log('dist-preview/index.html', (html.length / 1e6).toFixed(1) + ' MB')
