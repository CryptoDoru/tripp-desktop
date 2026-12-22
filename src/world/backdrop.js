import * as THREE from 'three'

/*
  One full-screen shader holds every background "channel".
  uA is the channel we are leaving, uB the one we are switching to, uMix the wipe.
  0 home  1 knxwledge  2 father  3 zack fox  4 devin morrison  5 ethereal
  6 erick the architect  7 cory henry  8 dom mclennon
  9 watch  10 mixes  11 merch  12 tripp  13 current video  14 helix
  It is drawn small, dithered down to a few colours per channel and blown up with hard pixels,
  like a 256-colour desktop wallpaper. That also makes it about nine times cheaper.
*/
const frag = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime, uMix, uAspect, uBeat, uVidAspect;
uniform int uA, uB;
uniform vec2 uPtr, uFocus, uSize;
uniform sampler2D uTile, uVid;

float h1(float n){ return fract(sin(n * 127.1) * 43758.5453); }
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float aa(float d, float w){ return smoothstep(w, -w, d); }

float tileRow(vec2 q, float cell){
  q /= vec2(cell, cell * .5);
  float r = floor(q.y);
  q.x += (mod(r, 2.) - .5) * uTime * .06 + r * .37;
  return texture2D(uTile, fract(q)).r;
}

// 0: the blackletter TRIPP wall from the old site, on a worse television
vec3 wHome(vec2 p){
  float slow = vn(vec2(p.y * 5., uTime * .5)) - .5;
  float jag = step(.93, vn(vec2(p.y * 26., floor(uTime * 9.) * 1.7))) * (h1(floor(p.y * 26.)) - .5);
  vec2 q = p; q.x += slow * .06 + jag * .09;
  float back = tileRow(q + vec2(0., uTime * .012), .42);
  float fr = tileRow(q * 1. + vec2(.1, -uTime * .02), .84);
  float frR = tileRow(q + vec2(.106, -uTime * .02), .84);
  float scan = .8 + .2 * mod(floor(vUv.y * uSize.y), 2.);
  vec3 c = vec3(.043, .043, .047);
  c += back * vec3(.16, .21, .2) * scan;
  c = mix(c, vec3(frR, fr, fr) * vec3(.50, .57, .54) * scan + .03, max(fr, frR) * .78);
  float d = length((p - uFocus) * vec2(.62, 1.));
  c += vec3(.72, .07, .05) * exp(-d * d * 9.) * .95;
  return c;
}
// 1: racing plate, halftone, red swirl
vec3 wKnx(vec2 p){
  vec2 q = rot(.42) * p; float g = .034;
  vec2 id = floor(q / g), f = fract(q / g) - .5;
  vec2 w = rot(-.42) * ((id + .5) * g);
  float r = .06 + .5 * smoothstep(.18, .95, length(w * vec2(.75, 1.)) + .14 * sin(w.x * 5. + uTime * .6) );
  vec3 c = mix(vec3(.945, .925, .88), vec3(.06), aa(length(f) - r, .06));
  vec2 s = p - uFocus - vec2(0., .1); float R = length(s), a = atan(s.y, s.x);
  float sw = abs(fract(a / 6.2831 + R * 9. - uTime * .22) - .5) * 2.;
  float disc = aa(R - .335, .004);
  vec3 red = mix(vec3(.945, .925, .88), vec3(.91, .42, .42), smoothstep(.42, .5, sw));
  return mix(c, red, disc);
}
// 2: a wall of eyeballs, all watching the cursor
vec3 wFather(vec2 p){
  p.y += uTime * .012; float g = .2;
  vec2 id = floor(p / g); p.x += mod(id.y, 2.) * g * .5; id = floor(p / g);
  vec2 f = p - (id + .5) * g;
  vec2 look = uPtr - (f * 0. + (id + .5) * g - vec2(mod(id.y, 2.) * g * .5, uTime * .012));
  look = normalize(look + 1e-4) * min(length(look) * .12, .03);
  float t = uTime * .35 + h2(id) * 9.; float blink = smoothstep(.0, .05, abs(fract(t) - .5) - .012);
  float open = mix(.07, 1., blink);
  float e = length(f * vec2(1., 1. / open)) - .077;
  float px = .0016;
  vec3 c = vec3(1.);
  float hatch = step(.5, fract((p.x + p.y) * 62.));
  c = mix(c, vec3(.05), hatch * .92 * step(.0, e) * step(length(f), .097));
  c = mix(c, vec3(.03), aa(abs(e) - .0042, px));
  c = mix(c, vec3(1.), aa(e + .004, px));
  float iris = length(f - look);
  float inE = aa(e + .004, px);
  c = mix(c, vec3(.03), inE * aa(abs(iris - .041) - .0035, px));
  c = mix(c, vec3(.03), inE * aa(iris - .025, px));
  c = mix(c, vec3(1.), inE * aa(length(f - look - vec2(.009, .01)) - .0075, px));
  return c;
}
// 3: zack fox dot com is a spreadsheet, so
vec3 wZack(vec2 p){
  vec2 cs = vec2(.21, .046); p.y += uTime * .02;
  vec2 q = p / cs; vec2 id = floor(q), f = fract(q);
  float odd = mod(id.y, 2.);
  vec3 dk = vec3(.153, .306, .02), lt = vec3(.90, .94, .867);
  vec3 bg = mix(lt, dk, odd), ink = mix(dk, lt, odd);
  float head = step(mod(id.y, 13.), .5);
  bg = mix(bg, vec3(.26, .52, .96), head); ink = mix(ink, lt, head);
  float len = 3. + floor(h2(id) * 9.);
  vec2 ch = vec2(f.x * 15. - .8, (f.y - .24) / .52);
  float cid = floor(ch.x);
  vec2 cf = vec2(fract(ch.x), ch.y);
  float on = step(0., ch.x) * step(cid, len) * step(0., cf.y) * step(cf.y, 1.) * step(cf.x, .74);
  float bit = step(.42, h2(floor(vec2(cf.x * 4., cf.y * 5.)) + cid * 7.1 + id * 13.7));
  float red = step(.8, h2(id + 3.3)) * (1. - head);
  vec3 c = mix(bg, mix(ink, vec3(.93, .05, .05), red), on * bit * .92);
  vec2 ln = min(f, 1. - f) * cs; c = mix(c, mix(bg, ink, .35), step(min(ln.x, ln.y), .0011));
  vec2 sid = floor((uPtr + vec2(0., uTime * .02)) / cs);
  if (sid == id) { c = mix(c, vec3(.1, .45, .91), step(min(ln.x, ln.y), .0036)); }
  return c;
}
// 4: dream soul, moon out
vec3 wDevin(vec2 p){
  float y = p.y + .5;
  vec3 c = mix(vec3(1., .80, .66), vec3(.90, .46, .56), smoothstep(0., .42, y));
  c = mix(c, vec3(.36, .20, .48), smoothstep(.3, .78, y));
  c = mix(c, vec3(.11, .08, .26), smoothstep(.68, 1.08, y));
  vec2 g = floor(p * 70.); float st = step(.985, h2(g)) * smoothstep(.42, .9, y);
  float tw = .5 + .5 * sin(uTime * 2.4 + h2(g + 2.) * 30.);
  c += st * tw * aa(length(fract(p * 70.) - .5) - .22, .1);
  vec2 m = p - uFocus - vec2(0., .16);
  for (int i = 0; i < 6; i++) { float fi = float(i); float R = .24 + fi * .115;
    float ring = length(m) - R; float inner = length(m + R * .11 * vec2(cos(uTime * .12 + fi * .35), sin(uTime * .12 + fi * .35))) - R * .97;
    c = mix(c, vec3(1., .95, .88), aa(ring, .0015) * (1. - aa(inner, .0015)) * (.85 - fi * .12)); }
  float cl = fbm(vec2(p.x * 2.4 - uTime * .03, p.y * 7.)); float band = smoothstep(.36, .0, y);
  c = mix(c, vec3(1., .92, .84), smoothstep(.42, .72, cl) * band * .85);
  return c;
}
// 5: mint and shards
vec3 wEthereal(vec2 p){
  vec2 q = rot(-.5) * (p - uFocus * .6);
  float tri = abs(fract(q.x * 3.2 + uTime * .05) - .5) * 2.;
  float tri2 = abs(fract(q.x * 8.7 - uTime * .09) - .5) * 2.;
  float v = q.y + tri * .16 + tri2 * .035;
  float k = fract(v * 4.4 - uTime * .07); float r = length(p * vec2(.7, 1.));
  float w = mix(.02, .5, smoothstep(.22, .85, r));
  float blk = aa(abs(k - .5) - w * .5, .012);
  vec3 c = mix(vec3(.31, 1., .62), vec3(.02, .05, .035), blk);
  float edge = aa(abs(abs(k - .5) - w * .5 - .03) - .008, .008) * step(.06, w);
  c = mix(c, vec3(.02, .05, .035), edge);
  return c;
}
// 6: architect's corner, sun on water
vec3 wErick(vec2 p){
  vec2 q = mod(p * vec2(4.6, 8.) + vec2(0., uTime * .1), 6.28318) - 250.; vec2 i = q; float c = 1.; float inten = .005;
  for (int n = 0; n < 4; n++) { float t = uTime * .5 * (1. - (3.2 / float(n + 1)));
    i = q + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1. / length(vec2(q.x / (sin(i.x + t) / inten), q.y / (cos(i.y + t) / inten))); }
  c /= 4.; c = 1.17 - pow(c, 1.4); float g = pow(abs(c), 8.);
  vec3 base = mix(vec3(.01, .16, .30), vec3(.05, .47, .60), smoothstep(-.5, .5, p.y + .3 * vn(p * 3.)));
  return clamp(base + g * vec3(.72, .92, .86), 0., 1.);
}
// 7: terry cloth rainbow
vec3 wCory(vec2 p){
  float R = length(p - vec2(uFocus.x, -.62)); float k = R * 7.5 - uTime * .12 + .02 * sin(atan(p.y + .62, p.x) * 24.);
  float id = mod(floor(k), 5.); float f = fract(k);
  vec3 c = id < 1. ? vec3(.84, .64, .43) : id < 2. ? vec3(.95, .86, .70) : id < 3. ? vec3(.47, .47, .20) : id < 4. ? vec3(.70, .31, .16) : vec3(.93, .69, .30);
  c *= .84 + .16 * smoothstep(0., .1, f) * smoothstep(1., .9, f);
  float loops = vn(p * vec2(330., 250.)) * .6 + vn(p * 120.) * .4;
  return c * (.74 + .46 * loops);
}
// 8: rings turning against each other
vec3 wDom(vec2 p){
  vec2 q = p - uFocus - vec2(0., .06); float r = length(q), a = atan(q.y, q.x) / 6.2831 + .5;
  float n = r * 11.; float id = floor(n), f = fract(n);
  float sp = (mod(id, 2.) - .5) * uTime * .09 + h1(id) ; float seg = fract(a + sp);
  float on = step(.10 + .1 * h1(id + 4.), seg) * step(.14, f) * step(f, mix(.34, .72, h1(id + 9.)));
  vec3 c = mix(vec3(.035), vec3(.19), on);
  float hot = on * step(.86, h1(id + 21.)); c = mix(c, vec3(.92), hot);
  return c;
}
// 9: no signal blue
vec3 wWatch(vec2 p){
  vec3 c = mix(vec3(.035, .06, .74), vec3(.08, .17, .93), p.y + .5 + .15 * sin(p.x * 2. + uTime * .2));
  float band = smoothstep(.09, .0, abs(p.y - (.5 - mod(uTime * .09, 1.3))));
  float fleck = step(1. - .10 * band - .0016, h2(floor(vec2(p.x * 90. + h1(floor(uTime * 24.)) * 90., p.y * 330.)) + floor(uTime * 24.)));
  c += fleck * (.35 + band * .5); c += band * vec3(.05, .07, .10);
  float bot = smoothstep(-.455, -.5, p.y); c = mix(c, vec3(.92), bot * step(.45, h2(floor(vec2(p.x * 60. + uTime * 40., p.y * 220.)))));
  return c;
}
// 10: grooves
vec3 wMix(vec2 p){
  vec2 q = p - uFocus; float r = length(q), a = atan(q.y, q.x);
  vec3 c = mix(vec3(.96, .77, .67), vec3(.91, .56, .45), smoothstep(0., 1.3, r));
  float g = sin(r * 150. - uTime * .8 + sin(a * 3. + uTime * .4) * 2.4 * r);
  c = mix(c, vec3(.80, .33, .27), smoothstep(.55, .95, g) * .5 * smoothstep(.2, .5, r));
  float sh = pow(abs(cos(a * 1. + .7 + .08 * sin(uTime))), 14.); c += sh * .14;
  float pulse = r - .30 - fract(uTime * 1.4 / 2.) * .9; c += uBeat * .35 * exp(-pulse * pulse * 220.);
  return c;
}
// 11: grain strips
vec3 wMerch(vec2 p){
  float gh = .1; float id = floor((p.y + .5) / gh); float fy = fract((p.y + .5) / gh) * gh; float W = uAspect * .5;
  float s = h1(id + 2.); float l = -W - .1 + (s * .9) * uAspect * .55 * (.5 + .5 * sin(uTime * (.12 + s * .1) + id * 1.9));
  float rr = W + .1 - (h1(id + 8.) * .8) * uAspect * .5 * (.5 + .5 * sin(uTime * (.1 + s * .09) + id * 2.7));
  vec2 c0 = vec2((l + rr) * .5, gh * .5), hf = vec2((rr - l) * .5, gh * .5 - .007);
  vec2 d = abs(vec2(p.x, fy) - c0) - hf + .015; float bx = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .015;
  float gx = p.x / uAspect + .5 + .16 * sin(p.y * 4. + uTime * .13);
  vec3 a = mix(vec3(.09, .07, .11), vec3(.86, .22, .20), smoothstep(.02, .38, gx));
  a = mix(a, vec3(.97, .66, .50), smoothstep(.34, .62, gx)); a = mix(a, vec3(.22, .32, .92), smoothstep(.64, 1., gx));
  a += (h2(floor(p * 420.) + floor(uTime * 12.) * .37) - .5) * .34;
  return mix(vec3(.90, .885, .86), clamp(a, 0., 1.), aa(bx, .0015));
}
// 12: colour bars, bent by whatever the antenna is sending
vec3 wTripp(vec2 p){
  float r = length(p - uFocus); float w = sin(r * 34. - uTime * 3.2) * exp(-r * 2.2);
  p += normalize(p - uFocus + 1e-4) * w * .022;
  p.x += step(.95, vn(vec2(p.y * 24., floor(uTime * 8.)))) * .03;
  float x = clamp(p.x / uAspect + .5, 0., .999); float i = floor(x * 7.);
  vec3 c = i < 1. ? vec3(.80) : i < 2. ? vec3(.80, .77, .10) : i < 3. ? vec3(.08, .74, .76) : i < 4. ? vec3(.10, .72, .16) : i < 5. ? vec3(.75, .12, .72) : i < 6. ? vec3(.80, .13, .12) : vec3(.09, .12, .78);
  if (p.y < -.3) { float j = floor(x * 7.); c = j < 1. ? vec3(.09, .12, .78) : j < 2. ? vec3(.06) : j < 3. ? vec3(.75, .12, .72) : j < 4. ? vec3(.06) : j < 5. ? vec3(.08, .74, .76) : j < 6. ? vec3(.06) : vec3(.80); }
  if (p.y < -.38) c = x < .18 ? vec3(.02, .13, .30) : x < .36 ? vec3(.92) : x < .54 ? vec3(.20, .05, .42) : vec3(.05);
  c += w * .22; return c;
}
// 13: LED wall of whatever video you are pointing at
vec3 wVid(vec2 p){
  float n = 60.; vec2 q = floor(p * n) / n + .5 / n; vec2 u = vec2(q.x / max(uAspect, uVidAspect) , q.y / max(1., uAspect / uVidAspect)) ;
  u = u * .92 + .5; u.x += (vn(vec2(q.y * 8., uTime)) - .5) * .02;
  vec3 c = texture2D(uVid, clamp(u, 0., 1.)).rgb; vec2 f = fract(p * n) - .5;
  float l = dot(c, vec3(.3, .6, .1));
  return c * mix(.32, 1.12, aa(length(f) - (.28 + .24 * l), .08));
}

// 14: hyperspace. dithered plasma with stars falling past
vec3 wHelix(vec2 p){
  float v = sin(p.x * 4. + uTime * .22) + sin(p.y * 6.5 - uTime * .31) + sin((p.x + p.y) * 4.6 + uTime * .17) + sin(length(p + vec2(sin(uTime * .1), cos(uTime * .13)) * .4) * 11. - uTime * .5);
  float k = v * .125 + .5;
  vec3 c = mix(vec3(.03, .02, .16), vec3(.16, .05, .46), smoothstep(.12, .5, k)); c = mix(c, vec3(.02, .46, .50), smoothstep(.5, .78, k)); c = mix(c, vec3(.96, .58, .47), smoothstep(.8, 1.02, k));
  for (int i = 0; i < 3; i++) { float z = float(i) + 1.; vec2 q = p * (9. + z * 6.); q.x += uTime * (1.7 / z); vec2 id = floor(q), f = fract(q) - .5;
    float on = step(.90, h2(id + z * 9.)); vec2 o = (vec2(h2(id + 3.), h2(id + 5.)) - .5) * .6; vec2 a = abs(f - o);
    float s = (step(a.x, .045) * step(a.y, .16) + step(a.y, .045) * step(a.x, .16)); c = mix(c, vec3(1., .97, .85), clamp(s, 0., 1.) * on / z); }
  return c;
}
float bayer(vec2 p){ vec2 a = mod(floor(p), 4.); float x = a.x, y = a.y;
  float m2 = mod(x, 2.) * 2. + mod(y, 2.) * 3. - 4. * mod(x, 2.) * mod(y, 2.);
  vec2 b = floor(a / 2.); float m1 = b.x * 2. + b.y * 3. - 4. * b.x * b.y; return (m2 * 4. + m1 + .5) / 16.; }

vec3 world(int id, vec2 p){
  if (id == 0) return wHome(p); if (id == 1) return wKnx(p); if (id == 2) return wFather(p); if (id == 3) return wZack(p);
  if (id == 4) return wDevin(p); if (id == 5) return wEthereal(p); if (id == 6) return wErick(p); if (id == 7) return wCory(p);
  if (id == 8) return wDom(p); if (id == 9) return wWatch(p); if (id == 10) return wMix(p); if (id == 11) return wMerch(p);
  if (id == 12) return wTripp(p); if (id == 14) return wHelix(p); return wVid(p);
}
void main(){
  vec2 p = (vUv - .5) * vec2(uAspect, 1.);
  vec3 c;
  if (uMix >= 1.) c = world(uB, p);
  else {
    // the old picture tears into strips and the new channel comes through
    float n = floor(vUv.y * 26.); float th = h1(n + float(uB) * 3.7) * .62; float k = smoothstep(th, th + .38, uMix);
    float side = h1(n + 40.) > .5 ? 1. : -1.; float edge = side > 0. ? vUv.x : 1. - vUv.x;
    float shove = (1. - k) * k * side * .5;
    bool isNew = edge < k * 1.02;
    c = isNew ? world(uB, p + vec2(shove * .6, 0.)) : world(uA, p + vec2(shove, 0.));
    float seam = exp(-abs(edge - k * 1.02) * 60.) * step(.001, k) * step(k, .999);
    c += seam * .5;
  }
  c = clamp(c, 0., 1.); float L = 7.;
  c = floor(c * L + bayer(vUv * uSize)) / L;
  gl_FragColor = vec4(c, 1.);
}`

function makeTile() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  const draw = () => {
    g.fillStyle = '#000'
    g.fillRect(0, 0, 1024, 512)
    g.fillStyle = '#fff'
    g.textAlign = 'center'
    g.font = '700 300px UnifrakturCook, serif'
    g.fillText('TRIPP', 512, 300)
    g.font = '700 130px UnifrakturCook, serif'
    g.fillText('404', 512, 440)
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.load('700 300px UnifrakturCook').then(draw)
  return tex
}

export class Backdrop {
  constructor() {
    const blank = new THREE.DataTexture(new Uint8Array([20, 20, 40, 255]), 1, 1)
    blank.needsUpdate = true
    this.u = {
      uTime: { value: 0 }, uMix: { value: 1 }, uAspect: { value: 1.6 }, uBeat: { value: 0 }, uVidAspect: { value: 16 / 9 },
      uA: { value: 0 }, uB: { value: 0 },
      uPtr: { value: new THREE.Vector2() }, uFocus: { value: new THREE.Vector2(0, -0.15) },
      uSize: { value: new THREE.Vector2(1, 1) }, uTile: { value: makeTile() }, uVid: { value: blank },
    }
    const quad = new THREE.PlaneGeometry(2, 2)
    this.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
    this.scene = new THREE.Scene()
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.scene.add(new THREE.Mesh(quad, new THREE.ShaderMaterial({
      uniforms: this.u, depthTest: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: frag,
    })))
    this.mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      uniforms: { t: { value: this.rt.texture } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1., 1.); }',
      fragmentShader: 'varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor = vec4(pow(texture2D(t, vUv).rgb, vec3(2.2)), 1.); }',
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -100
    this.current = 0
    this.pending = null
  }

  resize(w, h, px) {
    this.u.uSize.value.set(Math.ceil(w / px), Math.ceil(h / px))
    this.rt.setSize(this.u.uSize.value.x, this.u.uSize.value.y)
    this.u.uAspect.value = w / h
  }
  draw(renderer) {
    renderer.setRenderTarget(this.rt)
    renderer.render(this.scene, this.cam)
  }

  /** Switch channel. A switch that lands mid-wipe waits for the wipe to finish. */
  to(id, tex) {
    if (tex && id === 13 && this.u.uVid.value !== tex) {
      // changing the picture on the same channel still needs a wipe, so leave via blue
      if (this.current === 13 && this.u.uMix.value >= 1) this.start(9)
      this.pending = { id, tex }
      return this.flush()
    }
    if (id === (this.pending?.id ?? this.current)) return false
    this.pending = { id, tex }
    return this.flush()
  }
  flush() {
    if (!this.pending || this.u.uMix.value < 1) return false
    const { id, tex } = this.pending
    this.pending = null
    if (tex) this.u.uVid.value = tex
    if (id === this.current) return false
    this.start(id)
    return true
  }
  start(id) {
    this.u.uA.value = this.current
    this.u.uB.value = this.current = id
    this.u.uMix.value = 0
  }
  update(dt, t) {
    this.u.uTime.value = t
    if (this.u.uMix.value < 1) {
      this.u.uMix.value = Math.min(1, this.u.uMix.value + dt / 0.42)
      if (this.u.uMix.value >= 1) this.flush()
    }
  }
}
