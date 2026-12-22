/* 12 x 12 pixel icons. K ink, W white, R red, B blue, P peach, S steel, M mint */
const C = { K: '#1b0f0c', W: '#fff', R: '#e8352c', B: '#1b2be0', P: '#ffb08c', S: '#aab2bd', M: '#58ffa4' }
const draw = (rows) => {
  let out = ''
  rows.trim().split(/\s+/).forEach((r, y) => [...r].forEach((c, x) => { if (C[c]) out += `<path fill="${C[c]}" d="M${x} ${y}h1v1h-1z"/>` }))
  return `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${out}</svg>`
}
export const icons = {
  people: draw('............ .KKK....KKK. KWWWK..KWWWK KWKKWKKWKKWK KWKKWKKWKKWK KWWWWKKWWWWK KWWWWKKWWWWK .KWWK..KWWK. ..KK....KK.. .KKKKKKKKKK. ..KRRRRRRK.. ...KKKKKK...'),
  watch: draw('...K....K... ....K..K.... .....KK..... KKKKKKKKKKKK KBBBBBBBKSSK KBWBBBBBKRSK KBWWBBBBKSSK KBWWWBBBKSSK KBWWBBBBKSSK KBBBBBBBKSSK KKKKKKKKKKKK ..KK....KK..'),
  mixes: draw('....KKKK.... ..KKKKKKKK.. .KKSKKKKKKK. .KSKKKKKKKK. KKKKKRRKKKKK KKKKRWWRKKKK KKKKRWWRKKKK KKKKKRRKKKKK .KKKKKKKKSK. .KKKKKKKSKK. ..KKKKKKKK.. ....KKKK....'),
  merch: draw('............ .KKK....KKK. KMMMKKKKMMMK KMMMMMMMMMMK KKMMMMMMMMKK .KKMKMMKMKK. ..KMMMMMMK.. ..KMKKKKMK.. ..KMMMMMMK.. ..KMMMMMMK.. ..KMMMMMMK.. ..KKKKKKKK..'),
  helix: draw('RR........PP .RR......PP. ..RSSSSSSP.. ...RR..PP... ....RRPP.... ....PPRR.... ...PP..RR... ..PSSSSSSR.. .PP......RR. .PSSSSSSSSR. .PP......RR. ..PP....RR..'),
  tripp: draw('.....KS..... ....KSS..... ....KSS...S. ....KSS..SK. ....KSS.SK.. KKKKKKKKKKK. KRRRRRRRRRRK KRWKRRRWKRRK KRRRRRRRRRRK KRKKKKKKKRRK KRRRRRRRRRRK KKKKKKKKKKK.'),
}
