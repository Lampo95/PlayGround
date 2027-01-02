import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';

// ============================================================ DOM helpers
const $ = s => document.querySelector(s);
const ui = {
  hp:$('#hp'), mp:$('#mp'), st:$('#st'), hn:$('#hpnum'), mn:$('#mpnum'), sn:$('#stnum'),
  qtitle:$('#qtitle'), q:$('#qtext'), sub:$('#qsub'), pips:[...document.querySelectorAll('#pips .pip')],
  panel:$('#panel'), peye:$('#peye'), ptitle:$('#ptitle'), ptext:$('#ptext'), pclose:$('#pclose'),
  toast:$('#toast'), prompt:$('#prompt'), message:$('#message'), mspeaker:$('#mspeaker'), mline:$('#mline'),
  hurt:$('#hurt'), map:$('#map'), use:$('#use'), attack:$('#attack'), cast:$('#cast'),
  stick:$('#stick'), nub:$('#nub')
};
const isTouch = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
const LOW = isTouch || innerWidth < 900;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const rand = (() => { let s = 20270102; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })();

// ============================================================ Renderer & scene
const renderer = new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, LOW ? 1.5 : 1.75));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .93;
$('#game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#8699a6');
scene.fog = new THREE.FogExp2('#8b9daa', 0.0027);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 820);

// ---------------------------------------------------------- sky, stars, moon
const skyUniforms = {
  top:{ value:new THREE.Color('#0b1d34') }, mid:{ value:new THREE.Color('#3f6284') },
  horizon:{ value:new THREE.Color('#d99a87') }, low:{ value:new THREE.Color('#66727f') }
};
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), new THREE.ShaderMaterial({
  side:THREE.BackSide, depthWrite:false, fog:false, uniforms:skyUniforms,
  vertexShader:`varying vec3 vPos; void main(){ vPos=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader:`uniform vec3 top; uniform vec3 mid; uniform vec3 horizon; uniform vec3 low; varying vec3 vPos;
    void main(){
      float h=normalize(vPos).y;
      vec3 c=mix(horizon, mid, smoothstep(-0.03,0.22,h));
      c=mix(c, top, smoothstep(0.14,0.68,h));
      c=mix(c, low, smoothstep(0.0,-0.28,h));
      gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
}));
sky.renderOrder = -10; scene.add(sky);

function makeGlowTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.28, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glowTexCyan = makeGlowTexture('rgba(150,232,255,.8)', 'rgba(80,180,255,0)');
const glowTexWarm = makeGlowTexture('rgba(255,205,130,.85)', 'rgba(255,140,60,0)');
const glowTexWhite = makeGlowTexture('rgba(235,245,255,.75)', 'rgba(180,215,255,0)');
const snowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.45, 'rgba(238,247,255,.82)'); g.addColorStop(1, 'rgba(220,235,255,0)');
  x.fillStyle = g; x.beginPath(); x.arc(32, 32, 32, 0, Math.PI * 2); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

function makeGlowSprite(tex, color, scale, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, color, transparent:true, opacity, depthWrite:false, blending:THREE.AdditiveBlending, fog:false }));
  s.scale.setScalar(scale); return s;
}

const skyGroup = new THREE.Group(); scene.add(skyGroup);
{
  const pos = [];
  for (let i = 0; i < 560; i++) {
    const a = rand() * Math.PI * 2, h = rand() * 0.92 + 0.04, r = 462;
    const ch = Math.sqrt(1 - h * h);
    pos.push(Math.cos(a) * ch * r, h * r, Math.sin(a) * ch * r);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  skyGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ color:'#dbe9ff', size:2.2, sizeAttenuation:true, transparent:true, opacity:.85, fog:false, depthWrite:false })));
  const moonDir = new THREE.Vector3(0.4, 0.47, -0.78).normalize();
  const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 14), new THREE.MeshBasicMaterial({ color:'#f4ecd8', fog:false }));
  moon.position.copy(moonDir).multiplyScalar(432); skyGroup.add(moon);
  const halo = makeGlowSprite(glowTexWhite, '#dbe8ff', 95, .5); halo.position.copy(moon.position); skyGroup.add(halo);
}

// ---------------------------------------------------------- aurora borealis
const auroraMats = [];
function makeAurora(colorA, colorB, opacity, position, rotY) {
  const mat = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, side:THREE.DoubleSide, blending:THREE.AdditiveBlending, fog:false,
    uniforms:{
      uTime:{ value:0 }, uColorA:{ value:new THREE.Color(colorA) }, uColorB:{ value:new THREE.Color(colorB) },
      uOpacity:{ value:opacity }, uSeed:{ value:rand() * 10 }
    },
    vertexShader:`uniform float uTime; uniform float uSeed; varying vec2 vUv;
      void main(){
        vUv=uv; vec3 p=position;
        p.z += sin(p.x*7.0 + uTime*0.35 + uSeed)*0.85 + sin(p.x*17.0 - uTime*0.22 + uSeed)*0.4;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);
      }`,
    fragmentShader:`uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uOpacity; uniform float uSeed; varying vec2 vUv;
      void main(){
        float v=vUv.y;
        float curtain=pow(max(0.0, 1.0-abs(v-0.42)*1.7), 2.0);
        float wave=sin(vUv.x*46.0 + sin(vUv.x*9.0 + uTime*0.3 + uSeed)*2.6 + uTime*0.25);
        float rays=smoothstep(0.12,0.95, 0.5 + 0.33*wave + 0.2*sin(vUv.x*103.0 - uTime*0.45));
        float vertical=smoothstep(0.0,0.15,v)*smoothstep(1.0,0.55,v);
        float alpha=curtain*rays*vertical*uOpacity;
        vec3 col=mix(uColorA, uColorB, smoothstep(0.05,0.9, v + 0.18*sin(vUv.x*7.0+uSeed)));
        gl_FragColor=vec4(col, alpha);
      }`
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 80, 1), mat);
  m.position.copy(position); m.rotation.y = rotY; auroraMats.push(mat); scene.add(m); return m;
}
const auroraA = makeAurora('#ff5a7c', '#ffb199', 0.7, new THREE.Vector3(20, 92, -368), 0.04); auroraA.scale.set(480, 150, 1);
const auroraB = makeAurora('#45e8c6', '#8f83ff', 0.5, new THREE.Vector3(-95, 78, -352), -0.12); auroraB.scale.set(360, 112, 1);
const auroraC = makeAurora('#ff7b5c', '#ffd39b', 0.42, new THREE.Vector3(128, 70, -342), 0.18); auroraC.scale.set(270, 88, 1);

// ---------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight('#a3c3e6', '#4a4858', 1.22); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd4a6', 2.05);
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
const sc = sun.shadow.camera; sc.left = -58; sc.right = 58; sc.top = 58; sc.bottom = -58; sc.near = 5; sc.far = 230;
sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
scene.add(sun, sun.target);
const fill = new THREE.DirectionalLight('#6fa8ff', 0.45); fill.position.set(45, 30, -70); scene.add(fill);

const std = (color, rough = .88, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness:rough, metalness:metal, ...extra });
const M = {
  rock:std('#566570', .96, 0), rockLight:std('#7a8892', .93, 0),
  snow:std('#b9c8d3', .9, 0), snowBright:std('#d6e2e9', .87, 0),
  path:std('#6f757d', .97, 0, { side:THREE.DoubleSide }),
  pine:[std('#1d3b37', .95), std('#294b45', .95), std('#355b50', .95)],
  pineSnow:std('#cbd8e0', .89), bark:std('#4c3e34', .96)
};

// ============================================================ generic mesh helper
function addMesh(geometry, material, x, y, z, parent = scene, cast = true, receive = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; parent.add(m); return m;
}

// ============================================================ world layout
const START = { x:-16, z:28 };
const EIRA_POS = { x:7, z:1 };
const SHRINE_POS = { x:112, z:-94 };
const SHRINE_LIFT = 1.2;
const colliders = [];

function terrainHeight(x, z) {
  return Math.sin(x * .028) * .55 + Math.cos(z * .036) * .5 + Math.sin((x + z) * .017) * .58
    + Math.exp(-((x - SHRINE_POS.x) ** 2 + (z - SHRINE_POS.z) ** 2) / 1500) * 1.7
    + Math.exp(-((x - START.x) ** 2 + (z - START.z) ** 2) / 1800) * .4;
}
function worldHeight(x, z) {
  let y = terrainHeight(x, z);
  const d = Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z);
  if (d < 11.0) y += SHRINE_LIFT * (1 - smooth(8.7, 11.0, d));
  return y;
}

// route from the village to the shrine
const routeCurve = new THREE.CatmullRomCurve3([
  [-40, 38], [-28, 33], [-16, 28], [-4, 18], [7, 4], [20, -10], [36, -24],
  [54, -42], [74, -58], [94, -76], [112, -94], [118, -101]
].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'catmullrom', .5);
const pathSamples = routeCurve.getSpacedPoints(180);
function pathNormal(i) {
  const a = pathSamples[Math.max(0, i - 1)], b = pathSamples[Math.min(pathSamples.length - 1, i + 1)];
  const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
  return { x:-tz / l, z:tx / l, tx:tx / l, tz:tz / l };
}
function distToPath(x, z) {
  let m = 1e9;
  for (let i = 0; i < pathSamples.length; i += 2) {
    const p = pathSamples[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}

function buildRibbon(samples, width, material, lift = .07) {
  const verts = [], uvs = [], idx = []; let dist = 0;
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i], a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
    const tx = b.x - a.x, tz = b.z - a.z, l = Math.hypot(tx, tz) || 1;
    const nx = -tz / l * width / 2, nz = tx / l * width / 2;
    const y = worldHeight(p.x, p.z) + lift;
    verts.push(p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz);
    if (i > 0) dist += Math.hypot(p.x - samples[i - 1].x, p.z - samples[i - 1].z);
    uvs.push(0, dist, 1, dist);
    if (i < samples.length - 1) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; scene.add(m); return m;
}

// ---------------------------------------------------------- terrain, trail, river
{
  const geo = new THREE.PlaneGeometry(640, 640, 150, 150); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, terrainHeight(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const g = new THREE.Mesh(geo, std('#b4c5d1', .88, 0)); g.receiveShadow = true; scene.add(g);
}
buildRibbon(pathSamples.slice(0, 160), 5.2, M.path, .075);
{
  const riverSamples = [];
  for (let x = -330; x <= 330; x += 8) riverSamples.push({ x, z: 68 + Math.sin(x * .026) * 9 });
  buildRibbon(riverSamples, 24, std('#7fb0ca', .16, .35, { transparent:true, opacity:.9, side:THREE.DoubleSide }), .12);
}

// ---------------------------------------------------------- mountains ring
{
  const mCols = [std('#3f5369', .97, 0), std('#4a5f76', .97, 0)];
  for (let i = 0; i < 30; i++) {
    const a = i / 30 * Math.PI * 2 + rand() * .1, R = 272 + rand() * 48;
    const x = Math.cos(a) * R, z = Math.sin(a) * R - 15, h = 40 + rand() * 48, rad = 36 + rand() * 26;
    const baseY = terrainHeight(x, z) - 3;
    const m = addMesh(new THREE.ConeGeometry(rad, h, 7, 1), mCols[i % 2], x, baseY + h * .5, z, scene, false, false);
    m.rotation.y = rand() * Math.PI;
    // snow cap follows the cone slope exactly so it never overhangs the rock
    const cap = addMesh(new THREE.ConeGeometry(rad * .335, h * .335, 7, 1), std('#c3d2dc', .92, 0), x, baseY + h * .8475, z, scene, false, false);
    cap.rotation.y = m.rotation.y;
  }
}

// ---------------------------------------------------------- lore stones (positions first so trees avoid them)
const loreStones = [
  { idx:52, side:-1, title:'Pietra del Viandante', text:'«Il Canto non si leva con la voce,\nma con ciò che si sceglie di non dimenticare.»\n\n— Incisione del primo inverno' },
  { idx:102, side:1, title:'Pietra dei Lupi', text:'«I lupi del gelo non sono nati malvagi.\nCustodivano le braci quando il cielo si spezzò.\nChi le riprende, ne porti il peso.»' },
  { idx:146, side:-1, title:'Pietra del Santuario', text:'«Tre braci, tre notti, un solo canto.\nChi arriva senza fretta\nsente la neve nominarlo.»' }
].map(d => {
  const p = pathSamples[d.idx], n = pathNormal(d.idx);
  return { ...d, x:p.x + n.x * d.side * 6.6, z:p.z + n.z * d.side * 6.6, faceX:p.x, faceZ:p.z, read:false, group:null, runeMat:null };
});

// ---------------------------------------------------------- forest, rocks
const cabins = [
  { x:-29, z:25, tx:START.x + 2, tz:START.z },
  { x:-3, z:36, tx:START.x, tz:START.z - 2 },
  { x:-28, z:8, tx:-10, tz:16 }
];
const trees = [];
for (let i = 0; i < 900 && trees.length < 430; i++) {
  const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 242;
  const x = Math.cos(a) * r, z = Math.sin(a) * r - 22;
  if (distToPath(x, z) < 12.5) continue;
  if (Math.hypot(x - EIRA_POS.x, z - EIRA_POS.z) < 15) continue;
  if (Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z) < 19) continue;
  if (Math.hypot(x - START.x, z - START.z) < 11) continue;
  if (cabins.some(c => Math.hypot(x - c.x, z - c.z) < 12.5)) continue;
  if (loreStones.some(l => Math.hypot(x - l.x, z - l.z) < 5.5)) continue;
  trees.push({ x, z, s:.82 + rand() * .8, rot:rand() * Math.PI * 2 });
}
{
  const tiers = [
    { geo:new THREE.ConeGeometry(2.15, 3.8, 6), y:2.35, mat:M.pine[0] },
    { geo:new THREE.ConeGeometry(1.7, 3.4, 6), y:4.05, mat:M.pine[1] },
    { geo:new THREE.ConeGeometry(1.22, 3.0, 6), y:5.65, mat:M.pine[2] },
    { geo:new THREE.ConeGeometry(.72, 1.55, 6), y:6.82, mat:M.pineSnow }
  ];
  const dummy = new THREE.Object3D();
  for (const t of tiers) {
    const im = new THREE.InstancedMesh(t.geo, t.mat, trees.length);
    trees.forEach((s, i) => {
      dummy.position.set(s.x, worldHeight(s.x, s.z) + t.y * s.s, s.z);
      dummy.scale.setScalar(s.s); dummy.rotation.set(0, s.rot, 0); dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
    });
    im.castShadow = true; im.receiveShadow = false; im.computeBoundingSphere(); scene.add(im);
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.26, .4, 2.8, 6), M.bark, trees.length);
  trees.forEach((s, i) => {
    dummy.position.set(s.x, worldHeight(s.x, s.z) + 1.3 * s.s, s.z);
    dummy.scale.setScalar(s.s); dummy.rotation.set(0, s.rot, 0); dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
  });
  trunks.castShadow = true; trunks.computeBoundingSphere(); scene.add(trunks);
}
// scattered boulders
for (let i = 0; i < 120; i++) {
  const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 225;
  const x = Math.cos(a) * r, z = Math.sin(a) * r - 15;
  if (distToPath(x, z) < 9) continue;
  if (Math.hypot(x - START.x, z - START.z) < 9) continue;
  if (Math.hypot(x - EIRA_POS.x, z - EIRA_POS.z) < 10) continue;
  if (Math.hypot(x - SHRINE_POS.x, z - SHRINE_POS.z) < 15) continue;
  if (cabins.some(c => Math.hypot(x - c.x, z - c.z) < 9)) continue;
  if (loreStones.some(l => Math.hypot(x - l.x, z - l.z) < 5)) continue;
  const rr = .45 + rand() * 1.45, y = worldHeight(x, z);
  const rock = addMesh(new THREE.DodecahedronGeometry(rr, 0), i % 3 ? M.rock : M.rockLight, x, y + rr * .42, z);
  rock.rotation.set(rand() * 3, rand() * 3, rand() * 3); rock.scale.y = .78;
  if (rr > 1.25) addMesh(new THREE.DodecahedronGeometry(rr * .55, 0), M.snow, x, y + rr * .78, z).scale.y = .3;
}

// ---------------------------------------------------------- village cabins
const roofMat = std('#2e343d', .82, .05, { side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:1, polygonOffsetUnits:1 });
const roofSnowMat = std('#dae5ea', .86, 0, { side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });
const windowMat = std('#3b2a1c', .35, 0, { emissive:'#ffb256', emissiveIntensity:1.9 });

function quad(a, b, c, d, mat, parent) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
function makeCabin(x, z, tx, tz) {
  const g = new THREE.Group(); g.position.set(x, worldHeight(x, z), z);
  g.rotation.y = Math.atan2(tx - x, tz - z); scene.add(g);
  const wood = std('#5b4132', .93), woodDark = std('#3a2a22', .94), gable = std('#6b5040', .93, 0, { side:THREE.DoubleSide });
  addMesh(new THREE.BoxGeometry(7.7, .9, 6.1), M.rock, 0, .45, 0, g);
  addMesh(new THREE.BoxGeometry(7.2, 3.2, 5.6), wood, 0, 2.5, 0, g);
  for (const sx of [-3.56, 3.56]) for (const sz of [-2.76, 2.76]) addMesh(new THREE.BoxGeometry(.24, 3.3, .24), woodDark, sx, 2.45, sz, g);
  for (const sy of [1.05, 3.95]) {
    addMesh(new THREE.BoxGeometry(7.35, .19, .19), woodDark, 0, sy, 2.84, g);
    addMesh(new THREE.BoxGeometry(7.35, .19, .19), woodDark, 0, sy, -2.84, g);
  }
  for (const s of [-1, 1]) {
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute([-3.62, 4.1, s * 2.81, 3.62, 4.1, s * 2.81, 0, 6.45, s * 2.81], 3));
    gg.setIndex([0, 1, 2]); gg.computeVertexNormals();
    const tri = new THREE.Mesh(gg, gable); tri.castShadow = true; g.add(tri);
  }
  const eX = 4.55, eY = 4.05, rY = 6.6, zB = -3.7, zF = 3.7;
  for (const s of [-1, 1]) {
    quad([0, rY, zB], [s * eX, eY, zB], [s * eX, eY, zF], [0, rY, zF], roofMat, g);
    quad([0, rY + .1, zB + .16], [s * (eX - .12), eY + .11, zB + .16], [s * (eX - .12), eY + .11, zF - .16], [0, rY + .1, zF - .16], roofSnowMat, g);
  }
  addMesh(new THREE.BoxGeometry(.72, 2.2, .72), M.rock, 2.25, 5.7, -1.3, g);
  addMesh(new THREE.BoxGeometry(.94, .2, .94), M.snowBright, 2.25, 6.88, -1.3, g);
  // door and windows (front is +z)
  addMesh(new THREE.BoxGeometry(1.34, 2.45, .14), woodDark, 0, 2.08, 2.86, g);
  addMesh(new THREE.BoxGeometry(1.6, .2, .2), woodDark, 0, 3.38, 2.87, g);
  addMesh(new THREE.SphereGeometry(.07, 8, 6), std('#e0b95d', .3, .5), .42, 2.05, 2.96, g);
  for (const wx of [-2.25, 2.25]) {
    addMesh(new THREE.BoxGeometry(1.15, 1.05, .12), windowMat, wx, 2.62, 2.86, g, false, false);
    addMesh(new THREE.BoxGeometry(1.36, .13, .2), woodDark, wx, 3.2, 2.88, g);
    addMesh(new THREE.BoxGeometry(1.36, .13, .2), woodDark, wx, 2.04, 2.88, g);
    addMesh(new THREE.BoxGeometry(.09, 1.05, .2), woodDark, wx, 2.62, 2.9, g);
    addMesh(new THREE.BoxGeometry(1.15, .09, .2), woodDark, wx, 2.62, 2.9, g);
  }
  for (const sx of [-1, 1]) {
    addMesh(new THREE.BoxGeometry(.12, .95, 1.0), windowMat, sx * 3.62, 2.62, -.7, g, false, false);
    addMesh(new THREE.BoxGeometry(.2, 1.14, .12), woodDark, sx * 3.64, 2.62, -.7, g);
  }
  const halo = makeGlowSprite(glowTexWarm, '#ffb56a', 2.6, .32); halo.position.set(0, 2.9, 3.5); g.add(halo);
  colliders.push({ x, z, r:4.95 });
  return g;
}
cabins.forEach(c => makeCabin(c.x, c.z, c.tx, c.tz));
{
  const villageLight = new THREE.PointLight('#ffae63', 48, 34, 2); villageLight.position.set(-15, 6.2, 22); scene.add(villageLight);
}

// ---------------------------------------------------------- path lanterns
const lanternPositions = [];
for (const [idx, side] of [[18, -1], [52, 1], [84, -1], [114, 1], [142, -1]]) {
  const p = pathSamples[idx], n = pathNormal(idx);
  const x = p.x + n.x * side * 4.2, z = p.z + n.z * side * 4.2;
  const g = new THREE.Group(); g.position.set(x, worldHeight(x, z), z); scene.add(g);
  addMesh(new THREE.CylinderGeometry(.11, .17, 2.55, 6), M.bark, 0, 1.27, 0, g);
  addMesh(new THREE.BoxGeometry(.56, .15, .56), roofMat, 0, 2.95, 0, g);
  addMesh(new THREE.BoxGeometry(.34, .48, .34), std('#2c2f36', .6, .4), 0, 2.64, 0, g);
  addMesh(new THREE.SphereGeometry(.13, 8, 6), new THREE.MeshBasicMaterial({ color:'#ffbe6b', fog:false }), 0, 2.64, 0, g, false, false);
  const halo = makeGlowSprite(glowTexWarm, '#ffa45a', 1.8, .38); halo.position.set(0, 2.64, 0); g.add(halo);
  const l = new THREE.PointLight('#ffb05c', 16, 12, 2); l.position.set(0, 2.64, 0); g.add(l);
  colliders.push({ x, z, r:.42 });
  lanternPositions.push({ x, z });
}

// ---------------------------------------------------------- lore stones
for (const l of loreStones) {
  const g = new THREE.Group(); g.position.set(l.x, worldHeight(l.x, l.z), l.z); scene.add(g);
  g.rotation.y = Math.atan2(l.faceX - l.x, l.faceZ - l.z);
  addMesh(new THREE.BoxGeometry(1.7, 3.0, .72), M.rock, 0, 1.5, 0, g);
  const top = addMesh(new THREE.BoxGeometry(1.25, 1.25, .58), std('#61717e', .95), .08, 3.45, -.02, g); top.rotation.z = .1;
  const rm = std('#102d38', .35, .1, { emissive:'#7cebf1', emissiveIntensity:1.8 });
  addMesh(new THREE.BoxGeometry(.12, 1.4, .07), rm, -.28, 1.65, .39, g, false, false);
  addMesh(new THREE.BoxGeometry(.12, .9, .07), rm, 0, 1.9, .39, g, false, false);
  addMesh(new THREE.BoxGeometry(.12, 1.7, .07), rm, .28, 1.5, .39, g, false, false);
  const halo = makeGlowSprite(glowTexCyan, '#7fe8f0', 2.2, .32); halo.position.set(0, 1.7, .62); g.add(halo);
  l.group = g; l.runeMat = rm;
  colliders.push({ x:l.x, z:l.z, r:1.0 });
}

// ---------------------------------------------------------- shrine
const shrineFx = {};
function makeShrine() {
  const g = new THREE.Group(); const baseY = terrainHeight(SHRINE_POS.x, SHRINE_POS.z);
  g.position.set(SHRINE_POS.x, baseY, SHRINE_POS.z); scene.add(g);
  const stone = std('#75889b', .9), stoneDark = std('#526476', .9), stoneSnow = std('#cbd8e1', .86);
  addMesh(new THREE.CylinderGeometry(8.82, 13.0, 2.4, 40, 1, true), M.snow, 0, 0, 0, g, false, true);
  addMesh(new THREE.CylinderGeometry(8.8, 9.5, 1.15, 32), stone, 0, .575, 0, g);
  addMesh(new THREE.CylinderGeometry(8.76, 8.76, .1, 32), stoneSnow, 0, 1.15, 0, g, false, true);
  const runeMat = std('#0f3540', .3, .1, { emissive:'#62e9f3', emissiveIntensity:1.6 });
  for (let i = 0; i < 8; i++) {
    if (i === 7) continue; // opening toward the path
    const a = i * Math.PI / 4, px = Math.sin(a) * 7.6, pz = Math.cos(a) * 7.6;
    const pg = new THREE.Group(); pg.position.set(px, 0, pz); pg.rotation.y = a; g.add(pg);
    addMesh(new THREE.BoxGeometry(1.55, 4.2, 1.05), stone, 0, 3.3, 0, pg);
    addMesh(new THREE.BoxGeometry(1.9, .36, 1.35), stoneSnow, 0, 5.5, 0, pg);
    addMesh(new THREE.BoxGeometry(.95, .5, .85), stone, 0, 5.92, 0, pg);
    addMesh(new THREE.BoxGeometry(.26, 2.3, .08), runeMat, 0, 3.3, -.55, pg, false, false);
    const runeGlow = makeGlowSprite(glowTexCyan, '#7feaf3', 2.5, .32); runeGlow.position.set(0, 3.3, -.78); pg.add(runeGlow);
    colliders.push({ x:SHRINE_POS.x + px, z:SHRINE_POS.z + pz, r:1.15 });
  }
  // decorative ice shards
  const iceMat = std('#9bdcea', .12, .15, { transparent:true, opacity:.78 });
  for (const [ix, iz, s] of [[10.6, 2.8, .75], [-3.2, 10.4, .55], [5.6, 10.2, .42], [-10.7, -2.2, .6], [2.6, -10.9, .5]]) {
    const ice = addMesh(new THREE.OctahedronGeometry(s, 0), iceMat, ix, .45 + s * .5, iz, g);
    ice.scale.y = 1.9; ice.rotation.set(rand() * .4, rand() * 3, rand() * .4);
  }
  // central altar
  addMesh(new THREE.CylinderGeometry(1.55, 2.15, 1.3, 10), stoneDark, 0, 1.85, 0, g);
  addMesh(new THREE.CylinderGeometry(2.3, 2.3, .32, 10), stone, 0, 2.66, 0, g);
  const ring = addMesh(new THREE.TorusGeometry(1.22, .07, 6, 30), runeMat, 0, 2.84, 0, g, false, false); ring.rotation.x = Math.PI / 2;
  const orbMats = [];
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + Math.PI / 6, ox = Math.sin(a) * 1.45, oz = Math.cos(a) * 1.45;
    addMesh(new THREE.CylinderGeometry(.36, .24, .2, 8), stoneDark, ox, 2.92, oz, g);
    const om = std('#16323d', .3, .1, { emissive:'#7ff3ff', emissiveIntensity:.1 });
    orbMats.push(om);
    addMesh(new THREE.SphereGeometry(.23, 12, 10), om, ox, 3.12, oz, g, false, false);
  }
  colliders.push({ x:SHRINE_POS.x, z:SHRINE_POS.z, r:2.95 });
  // floating heart-crystal
  const coreMat = std('#164653', .25, .15, { emissive:'#5fe8f5', emissiveIntensity:1.3 });
  const core = addMesh(new THREE.OctahedronGeometry(1.0, 0), coreMat, 0, 5.6, 0, g, false, false); core.scale.y = 1.35;
  const coreGlow = makeGlowSprite(glowTexCyan, '#75edf7', 6.5, .5); coreGlow.position.set(0, 5.6, 0); g.add(coreGlow);
  const light = new THREE.PointLight('#69e5f2', 22, 28, 2); light.position.set(0, 5.4, 0); g.add(light);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.35, 1.45, 84, 20, 1, true),
    new THREE.MeshBasicMaterial({ color:'#8df5ff', transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide, fog:false }));
  beam.position.y = 46; beam.visible = false; g.add(beam);
  Object.assign(shrineFx, { group:g, baseY, runeMat, orbMats, coreMat, core, coreGlow, light, beam });
}
makeShrine();

// ---------------------------------------------------------- snowfall
const snowCount = LOW ? 260 : 420;
const snowPos = new Float32Array(snowCount * 3), snowVel = new Float32Array(snowCount);
for (let i = 0; i < snowCount; i++) {
  snowPos[i * 3] = START.x + (rand() - .5) * 72;
  snowPos[i * 3 + 1] = 2 + rand() * 30;
  snowPos[i * 3 + 2] = START.z + (rand() - .5) * 72;
  snowVel[i] = .8 + rand() * 1.5;
}
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
const snowPoints = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color:'#eef6ff', map:snowTex, size:.27, transparent:true, opacity:.85, depthWrite:false, sizeAttenuation:true }));
snowPoints.frustumCulled = false; scene.add(snowPoints);

// ============================================================ characters
function buildPlayerModel() {
  const g = new THREE.Group();
  const cloth = std('#3d5a73', .9), clothDark = std('#293e54', .92), leather = std('#6a4e36', .9), leatherDark = std('#3f2e22', .92);
  const fur = std('#8a7866', 1), skin = std('#d8ad8a', .85), steel = std('#b3c0cb', .32, .72), steelDark = std('#5a6672', .45, .55);
  const hair = std('#b57942', .9), gold = std('#d9b25b', .35, .6);
  const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-.2, .98, 0); legR.position.set(.2, .98, 0); g.add(legL, legR);
  for (const leg of [legL, legR]) {
    addMesh(new THREE.CylinderGeometry(.15, .17, .86, 8), clothDark, 0, -.42, 0, leg);
    addMesh(new THREE.CylinderGeometry(.18, .19, .34, 8), leatherDark, 0, -.79, 0, leg);
    addMesh(new THREE.BoxGeometry(.24, .17, .4), leatherDark, 0, -.9, .07, leg);
  }
  addMesh(new THREE.CylinderGeometry(.34, .43, .52, 10), cloth, 0, 1.08, 0, g);
  const torso = addMesh(new THREE.CylinderGeometry(.4, .34, .86, 10), cloth, 0, 1.62, 0, g); torso.scale.z = .82;
  const belt = addMesh(new THREE.TorusGeometry(.355, .055, 6, 16), leather, 0, 1.24, 0, g); belt.rotation.x = Math.PI / 2; belt.scale.z = .82;
  addMesh(new THREE.BoxGeometry(.17, .17, .08), gold, 0, 1.24, .31, g);
  const strap = addMesh(new THREE.BoxGeometry(.11, .92, .06), leather, .05, 1.62, .32, g); strap.rotation.z = -.62;
  const mantle = addMesh(new THREE.TorusGeometry(.37, .15, 7, 14), fur, 0, 1.98, 0, g); mantle.rotation.x = Math.PI / 2; mantle.scale.set(1.22, 1, 1);
  addMesh(new THREE.SphereGeometry(.23, 10, 8), fur, -.38, 1.99, .02, g).scale.set(1.1, .72, 1.1);
  addMesh(new THREE.SphereGeometry(.23, 10, 8), fur, .38, 1.99, .02, g).scale.set(1.1, .72, 1.1);
  addMesh(new THREE.CylinderGeometry(.1, .12, .16, 8), skin, 0, 2.13, 0, g);
  const head = addMesh(new THREE.SphereGeometry(.255, 14, 10), skin, 0, 2.33, 0, g); head.scale.set(1, 1.08, .95);
  const beard = addMesh(new THREE.ConeGeometry(.17, .36, 8), hair, 0, 2.03, .17, g); beard.rotation.x = .2;
  const helm = addMesh(new THREE.SphereGeometry(.29, 14, 8, 0, Math.PI * 2, 0, Math.PI * .56), steel, 0, 2.37, 0, g); helm.scale.set(1, 1.05, 1);
  addMesh(new THREE.BoxGeometry(.07, .24, .06), steel, 0, 2.29, .27, g);
  const band = addMesh(new THREE.TorusGeometry(.285, .035, 6, 18), steelDark, 0, 2.36, 0, g); band.rotation.x = Math.PI / 2;
  addMesh(new THREE.CylinderGeometry(.035, .025, .34, 6), hair, -.24, 2.16, .08, g);
  addMesh(new THREE.CylinderGeometry(.035, .025, .34, 6), hair, .24, 2.16, .08, g);
  const cloak = addMesh(new THREE.BoxGeometry(.78, 1.22, .07), std('#2b3d55', .94), 0, 1.48, -.35, g); cloak.rotation.x = -.08;
  addMesh(new THREE.BoxGeometry(.82, .16, .1), fur, 0, 2.0, -.34, g);
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-.48, 1.94, 0); armR.position.set(.48, 1.94, 0); g.add(armL, armR);
  for (const [arm, sx] of [[armL, -1], [armR, 1]]) {
    const a = addMesh(new THREE.CylinderGeometry(.115, .13, .74, 8), cloth, 0, -.34, 0, arm); a.rotation.z = sx * -.1;
    addMesh(new THREE.SphereGeometry(.11, 8, 6), leatherDark, sx * .04, -.72, 0, arm);
  }
  const shield = addMesh(new THREE.CylinderGeometry(.43, .43, .09, 16), steelDark, -.66, 1.4, .1, g); shield.rotation.set(Math.PI / 2, 0, .12);
  const boss = addMesh(new THREE.SphereGeometry(.16, 10, 8), steel, -.66, 1.4, .16, g); boss.scale.z = .55;
  const rim = addMesh(new THREE.TorusGeometry(.43, .045, 6, 20), steel, -.66, 1.4, .16, g); rim.rotation.set(0, .12, 0);
  const sword = new THREE.Group(); sword.position.set(.64, 1.35, .16); g.add(sword);
  const grip = addMesh(new THREE.CylinderGeometry(.045, .05, .26, 6), leatherDark, 0, 0, -.13, sword); grip.rotation.x = Math.PI / 2;
  addMesh(new THREE.BoxGeometry(.4, .075, .075), gold, 0, 0, .03, sword);
  addMesh(new THREE.BoxGeometry(.1, .035, 1.32), steel, 0, 0, .72, sword);
  const tip = addMesh(new THREE.ConeGeometry(.072, .28, 4), steel, 0, 0, 1.52, sword); tip.rotation.x = Math.PI / 2;
  sword.rotation.set(-.45, .34, 0);
  const slashMat = new THREE.MeshBasicMaterial({ color:'#dff6ff', transparent:true, opacity:0, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  const slash = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.85, 26, 1, Math.PI / 2 - 1.2, 2.4), slashMat);
  slash.rotation.x = Math.PI / 2; slash.position.set(0, 1.38, .11); slash.visible = false; g.add(slash);
  g.userData = { legL, legR, armL, armR, sword, slash, baseYaw: .34 };
  return g;
}

const playerGroup = buildPlayerModel(); scene.add(playerGroup);
const eiraGroup = (() => {
  const g = new THREE.Group();
  const robe = std('#7a3540', .92), robeDark = std('#4d2532', .93), fur = std('#b9b3aa', 1), skin = std('#e0bea1', .85), silver = std('#d9dde6', .8);
  addMesh(new THREE.ConeGeometry(.56, 1.9, 10), robe, 0, .95, 0, g);
  addMesh(new THREE.CylinderGeometry(.3, .42, .7, 10), robeDark, 0, 1.95, 0, g);
  const collar = addMesh(new THREE.TorusGeometry(.3, .11, 6, 14), fur, 0, 2.25, 0, g); collar.rotation.x = Math.PI / 2;
  addMesh(new THREE.SphereGeometry(.235, 14, 10), skin, 0, 2.55, 0, g);
  addMesh(new THREE.SphereGeometry(.27, 14, 10, 0, Math.PI * 2, 0, Math.PI * .62), robeDark, 0, 2.6, -.03, g);
  addMesh(new THREE.BoxGeometry(.42, .62, .16), silver, 0, 2.3, -.24, g);
  for (const sx of [-.42, .42]) { const arm = addMesh(new THREE.CylinderGeometry(.09, .11, .72, 8), robe, sx, 1.95, .06, g); arm.rotation.z = sx * -.35; }
  const staff = new THREE.Group(); staff.position.set(.62, 0, .22); g.add(staff);
  addMesh(new THREE.CylinderGeometry(.055, .075, 3.15, 6), std('#5b4637', .9), 0, 1.57, 0, staff);
  const crystal = addMesh(new THREE.OctahedronGeometry(.26, 0), std('#14414e', .2, .2, { emissive:'#66edf7', emissiveIntensity:2.2 }), 0, 3.32, 0, staff, false, false); crystal.scale.y = 1.35;
  const halo = makeGlowSprite(glowTexCyan, '#7feaf3', 2.3, .55); halo.position.set(0, 3.32, 0); staff.add(halo);
  const l = new THREE.PointLight('#73e7f2', 7, 8, 2); l.position.set(0, 3.32, 0); staff.add(l);
  g.userData = { crystal, staff };
  g.position.set(EIRA_POS.x, worldHeight(EIRA_POS.x, EIRA_POS.z), EIRA_POS.z);
  g.rotation.y = -.7; scene.add(g); colliders.push({ x:EIRA_POS.x, z:EIRA_POS.z, r:.85 });
  return g;
})();

// ============================================================ wolves
const wolves = [];
function makeHealthBar() {
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 22;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map:tex, transparent:true, depthTest:false, depthWrite:false, fog:false }));
  spr.scale.set(1.55, .27, 1); spr.renderOrder = 5;
  return { canvas, ctx:canvas.getContext('2d'), tex, spr, last:-1 };
}
function drawHealthBar(hb, ratio) {
  const x = hb.ctx; x.clearRect(0, 0, 128, 22);
  x.fillStyle = 'rgba(7,13,19,.88)'; x.fillRect(2, 4, 124, 14);
  x.strokeStyle = 'rgba(232,210,165,.8)'; x.lineWidth = 2; x.strokeRect(2, 4, 124, 14);
  const g = x.createLinearGradient(4, 0, 124, 0); g.addColorStop(0, '#b33a35'); g.addColorStop(1, '#f08a6a');
  x.fillStyle = g; x.fillRect(4, 6, 120 * clamp(ratio, 0, 1), 10);
  hb.tex.needsUpdate = true;
}
function buildWolf(x, z) {
  const g = new THREE.Group(); g.position.set(x, worldHeight(x, z), z);
  const bodyMat = std('#5b5f6c', .92), darkMat = std('#343845', .93), legMat = std('#444957', .93);
  const eyeMat = new THREE.MeshBasicMaterial({ color:'#9df3ff', fog:false });
  const body = addMesh(new THREE.CapsuleGeometry(.4, 1.0, 6, 10), bodyMat, 0, 1.02, 0, g); body.rotation.x = Math.PI / 2;
  addMesh(new THREE.SphereGeometry(.43, 12, 9), bodyMat, 0, 1.07, .52, g).scale.set(1, 1.06, 1.02);
  addMesh(new THREE.SphereGeometry(.39, 12, 9), bodyMat, 0, 1.03, -.55, g).scale.set(1.04, .96, 1.04);
  const head = new THREE.Group(); head.position.set(0, 1.28, .86); g.add(head);
  const neck = addMesh(new THREE.CylinderGeometry(.22, .31, .5, 8), bodyMat, 0, -.12, .06, head); neck.rotation.x = .7;
  addMesh(new THREE.SphereGeometry(.3, 12, 9), bodyMat, 0, .1, .22, head).scale.set(1, .92, 1.06);
  addMesh(new THREE.BoxGeometry(.21, .16, .34), darkMat, 0, .02, .52, head);
  addMesh(new THREE.SphereGeometry(.065, 8, 6), darkMat, 0, .05, .72, head);
  for (const sx of [-.19, .19]) {
    const ear = addMesh(new THREE.ConeGeometry(.1, .3, 5), darkMat, sx, .38, .14, head); ear.rotation.z = sx * -.2;
    addMesh(new THREE.SphereGeometry(.045, 7, 5), eyeMat, sx * .62, .15, .43, head, false, false);
  }
  const legs = [];
  for (const sx of [-.27, .27]) for (const sz of [-.52, .54]) {
    const lg = new THREE.Group(); lg.position.set(sx, .86, sz); g.add(lg);
    addMesh(new THREE.CylinderGeometry(.07, .09, .66, 6), legMat, 0, -.36, 0, lg);
    addMesh(new THREE.BoxGeometry(.17, .13, .23), darkMat, 0, -.7, .06, lg);
    legs.push(lg);
  }
  const tail = addMesh(new THREE.ConeGeometry(.11, .74, 6), darkMat, 0, 1.25, -.98, g); tail.rotation.x = -2.15;
  const frostMat = std('#173a46', .3, .1, { emissive:'#79e7f2', emissiveIntensity:1.5 });
  for (const fz of [-.25, .02, .28]) { const c = addMesh(new THREE.OctahedronGeometry(.105, 0), frostMat, 0, 1.44, fz, g, false, false); c.scale.set(.7, 1.35, .7); }
  g.scale.setScalar(1.08);
  const hb = makeHealthBar(); hb.spr.position.set(0, 2.15, 0); hb.spr.visible = false; g.add(hb.spr);
  const w = { group:g, spawn:{ x, z }, hp:70, maxHp:70, alive:true, hit:0, dying:0, phase:rand() * 6, aggro:false, attackCd:0, wanderA:rand() * 6, mats:{ body:bodyMat, dark:darkMat }, hb, legs, head, tail, baseScale:1.08 };
  wolves.push(w); scene.add(g);
}
buildWolf(33, -25); buildWolf(57, -47); buildWolf(84, -68);

// ============================================================ particles & embers
const effects = [];
function spawnBurst(pos, color, count = 14, speed = 5, size = .22, life = .6, gravity = 6) {
  const positions = new Float32Array(count * 3), vel = [];
  for (let i = 0; i < count; i++) {
    positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y; positions[i * 3 + 2] = pos.z;
    const a = rand() * Math.PI * 2, u = rand() * 2 - 1, s = Math.sqrt(1 - u * u), sp = speed * (.35 + rand() * .65);
    vel.push(new THREE.Vector3(Math.cos(a) * s * sp, Math.abs(u) * sp * .9 + .5, Math.sin(a) * s * sp));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color, map:snowTex, size:size * 1.6, transparent:true, opacity:1, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; scene.add(pts);
  effects.push({ type:'burst', pts, vel, age:0, life, gravity });
}
function spawnRing(pos, color, maxR = 2.5, life = .45) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent:true, opacity:.85, side:THREE.DoubleSide, depthWrite:false, blending:THREE.AdditiveBlending, fog:false });
  const m = new THREE.Mesh(new THREE.RingGeometry(.8, 1.0, 28), mat); m.rotation.x = -Math.PI / 2;
  m.position.copy(pos); m.position.y += .07; scene.add(m);
  effects.push({ type:'ring', mesh:m, age:0, life, maxR });
}
function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]; e.age += dt; const t = e.age / e.life;
    if (e.type === 'burst') {
      const p = e.pts.geometry.attributes.position;
      for (let j = 0; j < e.vel.length; j++) {
        const v = e.vel[j]; p.array[j * 3] += v.x * dt; p.array[j * 3 + 1] += v.y * dt; p.array[j * 3 + 2] += v.z * dt; v.y -= e.gravity * dt;
      }
      p.needsUpdate = true; e.pts.material.opacity = Math.max(0, 1 - t);
    } else {
      e.mesh.scale.setScalar(1 + t * e.maxR); e.mesh.material.opacity = .85 * Math.max(0, 1 - t);
    }
    if (t >= 1) {
      if (e.type === 'burst') { scene.remove(e.pts); e.pts.geometry.dispose(); e.pts.material.dispose(); }
      else { scene.remove(e.mesh); e.mesh.geometry.dispose(); e.mesh.material.dispose(); }
      effects.splice(i, 1);
    }
  }
}

const droppedEmbers = [];
function spawnEmberDrop(x, z) {
  const g = new THREE.Group(); g.position.set(x, worldHeight(x, z) + 1.05, z);
  const core = addMesh(new THREE.OctahedronGeometry(.24, 0), std('#163c48', .25, .1, { emissive:'#7ff3ff', emissiveIntensity:2.6 }), 0, 0, 0, g, false, false);
  core.scale.y = 1.35;
  const halo = makeGlowSprite(glowTexCyan, '#8ff4ff', 2.6, .85); g.add(halo);
  scene.add(g);
  droppedEmbers.push({ x, z, mesh:g, halo, phase:rand() * 6 });
}

// ============================================================ game state, audio & UI
const state = { started:false, quest:0, embers:0, gameOver:false, downed:false, victoryT:-1, time:0 };
const player = { x:START.x, z:START.z, yaw:Math.PI, hp:100, mp:60, st:100, attack:0, spellCd:0, invuln:0, walk:0, walkAmp:0, lastHurt:-99 };
let camYaw = Math.PI;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
let lastPromptKey = '';

const Sound = {
  ctx:null, master:null, windGain:null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = .55; this.master.connect(this.ctx.destination);
      // ambient wind
      const len = Math.floor(this.ctx.sampleRate * 4), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 360;
      const g = this.ctx.createGain(); g.gain.value = .05; this.windGain = g;
      src.connect(lp).connect(g).connect(this.master); src.start();
    } catch (e) { this.ctx = null; }
  },
  tone(freq, dur, { type = 'sine', vol = .15, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + .05);
  },
  noise(dur, vol, freq, q = 1) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, len = Math.max(1, Math.floor(this.ctx.sampleRate * dur)), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(70, freq * .35), t + dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f).connect(g).connect(this.master); src.start(t); src.stop(t + dur + .05);
  },
  sfx(name) {
    switch (name) {
      case 'swing': this.noise(.16, .2, 1100, 1.4); break;
      case 'hit': this.tone(120, .15, { type:'square', vol:.13, slide:-55 }); this.noise(.1, .2, 700, 1); break;
      case 'pickup': this.tone(740, .22, { vol:.14 }); this.tone(1110, .34, { vol:.11, delay:.09 }); break;
      case 'spell': this.tone(560, .32, { vol:.11, slide:-300 }); this.noise(.24, .09, 1600, 2); break;
      case 'blast': this.noise(.36, .22, 360, .8); this.tone(150, .3, { vol:.14, slide:-85 }); break;
      case 'hurt': this.tone(150, .22, { type:'sawtooth', vol:.11, slide:-70 }); break;
      case 'talk': this.tone(330, .09, { type:'triangle', vol:.055 }); break;
      case 'quest': [523, 659, 784].forEach((f, i) => this.tone(f, .42, { vol:.09, delay:i * .11 })); break;
      case 'victory': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, .8, { vol:.11, delay:i * .15 })); break;
      case 'growl': this.noise(.3, .1, 220, 2); break;
    }
  }
};

let toastTimer = 0, narrTimer = 0, hurtTimer = 0;
function showToast(text) {
  ui.toast.textContent = text; ui.toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 2300);
}
function narrator(speaker, line, duration = 6500) {
  ui.mspeaker.textContent = speaker; ui.mline.textContent = line;
  ui.message.classList.remove('hidden');
  clearTimeout(narrTimer); narrTimer = setTimeout(() => ui.message.classList.add('hidden'), duration);
}
function flashHurt() {
  ui.hurt.classList.add('on'); clearTimeout(hurtTimer);
  hurtTimer = setTimeout(() => ui.hurt.classList.remove('on'), 90);
}

// ---------------------------------------------------------- panel / dialogues
let panelOpen = false, panelCb = null;
function openPanel(eye, title, text, button = 'CONTINUA', onClose = null) {
  ui.peye.textContent = eye; ui.ptitle.textContent = title; ui.ptext.textContent = text; ui.pclose.textContent = button;
  panelCb = onClose; panelOpen = true; ui.panel.classList.add('open'); ui.prompt.classList.remove('show');
  keys.clear(); stickInput = { x:0, y:0 }; ui.nub.style.transform = 'translate(0,0)'; drag = null;
  Sound.sfx('talk');
}
function closePanel() {
  if (!panelOpen) return; panelOpen = false; ui.panel.classList.remove('open');
  const cb = panelCb; panelCb = null; Sound.sfx('talk'); if (cb) cb();
}
ui.pclose.addEventListener('click', closePanel);

// ---------------------------------------------------------- quest log
function setQuest() {
  const q = state.quest, e = state.embers;
  let title = '', main = '', sub = '';
  if (q === 0) {
    title = 'Capitolo I · L’Aurora Rossa'; main = 'Raggiungi Eira al Passo dei Pini';
    sub = 'La Custode attende accanto al sentiero, oltre le capanne.';
  } else if (q === 1 && e < 3) {
    title = 'Capitolo II · Le Braci d’Argento'; main = `Abbatti i lupi e recupera le braci · ${e}/3`;
    sub = 'I lupi si annidano lungo il sentiero che sale verso il santuario.';
  } else if (q === 1) {
    title = 'Capitolo III · Il Santuario'; main = 'Porta le tre braci al Santuario del Canto';
    sub = 'Segui il sentiero verso nord-est, dove danza l’aurora.';
  } else if (q === 2) {
    title = 'Capitolo IV · Il Canto'; main = 'Pronuncia il Canto presso l’altare (✧ o E)';
    sub = 'Le braci riposano nelle cavità. Il santuario attende la tua voce.';
  } else {
    title = 'Epilogo · La Valle Ricorda'; main = 'Il Canto è stato restaurato';
    sub = 'L’aurora torna a danzare sopra il Passo.';
  }
  ui.qtitle.textContent = title; ui.q.textContent = main; ui.sub.textContent = sub;
  ui.pips.forEach((p, i) => p.classList.toggle('on', i < e));
  updateShrineVisuals(); lastPromptKey = '';
}

function updateShrineVisuals() {
  const q = state.quest, won = q >= 3, q2 = q === 2;
  shrineFx.runeMat.emissiveIntensity = won ? 3.4 : q2 ? 2.8 : 1.5;
  shrineFx.runeMat.emissive.set(won ? '#ffe2a0' : '#62e9f3');
  shrineFx.orbMats.forEach(m => { m.emissiveIntensity = (q2 || won) ? 3.4 : .1; });
  shrineFx.coreMat.emissiveIntensity = won ? 3.8 : q2 ? 2.6 : 1.25;
  shrineFx.coreGlow.material.opacity = won ? .82 : q2 ? .55 : .42;
  const glowScale = won ? 9.5 : q2 ? 7 : 6.2; shrineFx.coreGlow.scale.setScalar(glowScale);
  shrineFx.light.intensity = won ? 60 : q2 ? 36 : 22;
  shrineFx.beam.visible = q2 || won;
  shrineFx.beam.material.opacity = won ? .24 : q2 ? .085 : 0;
  shrineFx.beam.material.color.set(won ? '#ffe3a4' : '#8df5ff');
}

// ---------------------------------------------------------- stats / narrative
function updateStats() {
  ui.hp.style.width = clamp(player.hp, 0, 100) + '%';
  ui.mp.style.width = clamp(player.mp / 60 * 100, 0, 100) + '%';
  ui.st.style.width = clamp(player.st, 0, 100) + '%';
  ui.hn.textContent = Math.max(0, Math.ceil(player.hp));
  ui.mn.textContent = Math.max(0, Math.ceil(player.mp));
  ui.sn.textContent = Math.max(0, Math.ceil(player.st));
}

// ============================================================ input state
const keys = new Set();
let stickInput = { x:0, y:0 };
let drag = null;

// ============================================================ interaction, combat & story
function canAct() { return state.started && !panelOpen && !state.gameOver && !state.downed; }

function nearestContext() {
  if (!canAct()) return null;
  const px = player.x, pz = player.z;
  if (Math.hypot(px - EIRA_POS.x, pz - EIRA_POS.z) < 7 && (state.quest === 0 || state.quest === 1)) return { type:'eira', short:'PARLA', long:'Parla a Eira' };
  const dS = Math.hypot(px - SHRINE_POS.x, pz - SHRINE_POS.z);
  if (dS < 9.2) {
    if (state.quest === 1 && state.embers >= 3) return { type:'deposit', short:'BRACI', long:'Deposita le braci sull’altare' };
    if (state.quest === 2) return { type:'chant', short:'CANTA', long:'Pronuncia il Canto' };
    if (state.quest === 1) return { type:'shrine', short:'OSSERVA', long:'Osserva l’altare' };
  }
  for (const l of loreStones) if (!l.read && Math.hypot(px - l.x, pz - l.z) < 4.4) return { type:'lore', target:l, short:'LEGGI', long:'Leggi la pietra runica' };
  return null;
}

function updatePrompt(ctx) {
  const key = ctx ? ctx.type + (ctx.target ? ':' + ctx.target.title : '') : '';
  if (key !== lastPromptKey) {
    lastPromptKey = key;
    ui.use.textContent = ctx ? ctx.short : 'ESAMINA';
    ui.use.classList.toggle('ready', !!ctx);
    if (ctx) { ui.prompt.innerHTML = `<kbd>${isTouch ? 'Tocca' : 'E'}</kbd>${ctx.long}`; ui.prompt.classList.add('show'); }
    else ui.prompt.classList.remove('show');
  }
  const castReady = canAct() && state.quest === 2 && Math.hypot(player.x - SHRINE_POS.x, player.z - SHRINE_POS.z) < 9.2;
  ui.cast.classList.toggle('ready', castReady);
}

function doInteract() {
  if (!canAct()) return;
  const ctx = nearestContext(); if (!ctx) return;
  if (ctx.type === 'eira') {
    if (state.quest === 0) {
      const ready = state.embers >= 3;
      openPanel('Incontro al Passo', 'Eira, Custode della Valle', ready
        ? '«Vedo la luce delle braci sul tuo mantello... Le hai strappate ai lupi prima ancora che io pronunciassi il tuo compito.\n\nIl Santuario del Canto giace a nord-est, dove il sentiero si arrampica tra le pietre runiche. Portale all’altare, viandante: la valle non ha più tempo.»'
        : '«Il tuo passo è più pesante della neve, viandante.\n\nDa quando l’aurora si è tinta di rosso, tre lupi del gelo hanno rubato le Braci d’Argento dal Santuario. Senza di esse il Canto sotto la Neve tace, e l’inverno non avrà più fine.\n\nSeguono il sentiero verso nord. Abbattili, raccogli le tre braci e portale all’altare. Io custodirò il Passo.»',
        'CONTINUA', () => {
          state.quest = 1; setQuest(); Sound.sfx('quest');
          if (state.embers < 3) narrator('Eira, Custode della Valle', '«Che il gelo non ti prenda, viandante. Segui la luce delle lanterne.»');
          else narrator('Eira, Custode della Valle', '«Corri al Santuario. Il Canto non aspetterà a lungo.»');
        });
    } else if (state.quest === 1) {
      if (state.embers < 3) openPanel('Incontro al Passo', 'Eira, Custode della Valle', `«I lupi del gelo seguono il sentiero verso nord, oltre le pietre runiche. Ne mancano ancora ${3 - state.embers}: ascolta il ghiaccio, le braci cantano quando sono vicine.\n\nSegui i bagliori rossi sulla mappa del Passo.»`);
      else openPanel('Incontro al Passo', 'Eira, Custode della Valle', '«Le sento, sul tuo mantello: tre voci d’argento. Ora corri al Santuario, a nord-est, e deponile sull’altare. Quando il vento tacerà, pronuncia il Canto.»');
    }
    return;
  }
  if (ctx.type === 'shrine') {
    openPanel('Santuario del Canto', 'L’Altare delle Braci', `Le tre cavità dell’altare sono vuote. Mancano ancora ${3 - state.embers} braci d’argento.\n\nIl Canto sotto la Neve potrà risvegliarsi solo quando tutte e tre riposeranno qui.`);
    return;
  }
  if (ctx.type === 'deposit') {
    state.quest = 2; setQuest(); Sound.sfx('quest');
    const base = new THREE.Vector3(SHRINE_POS.x, shrineFx.baseY, SHRINE_POS.z);
    spawnRing(new THREE.Vector3(base.x, base.y + 1.35, base.z), '#8ff4ff', 7, .95);
    spawnBurst(new THREE.Vector3(base.x, base.y + 3.2, base.z), '#a5f6ff', 28, 6, .26, 1.1, 2);
    openPanel('Santuario del Canto', 'Le Braci tornano al loro posto', 'Una ad una, le braci si posano nelle cavità di ghiaccio. Il santuario vibra, e il vento trattiene il respiro.\n\nOra pronuncia il Canto: evoca il tuo Focus (✧) presso l’altare, oppure tocca CANTA.', 'CONTINUA', () => narrator('Il Santuario', 'Il Canto attende la tua voce.', 5000));
    return;
  }
  if (ctx.type === 'chant') { winGame(); return; }
  if (ctx.type === 'lore') {
    const l = ctx.target; l.read = true; l.runeMat.emissiveIntensity = .35; l.runeMat.emissive.set('#8a7b62');
    const found = loreStones.filter(x => x.read).length;
    openPanel(`Pietra runica · ${found}/3`, l.title, l.text, 'CONTINUA', () => { if (found === 3) showToast('Hai letto tutte le pietre runiche del Passo'); });
  }
}

function damageWolf(w, dmg, dirX, dirZ) {
  if (!w.alive) return;
  w.hp -= dmg; w.hit = .24; w.aggro = true;
  w.mats.body.emissive.set('#ff5b4a'); w.mats.body.emissiveIntensity = 1.1;
  w.mats.dark.emissive.set('#ff5b4a'); w.mats.dark.emissiveIntensity = .65;
  const ratio = clamp(w.hp / w.maxHp, 0, 1); drawHealthBar(w.hb, ratio); w.hb.last = ratio; w.hb.spr.visible = true; w.hb.spr.material.opacity = 1;
  const wx = w.group.position.x, wz = w.group.position.z, wy = worldHeight(wx, wz);
  spawnBurst(new THREE.Vector3(wx, wy + 1.25, wz), '#cfefff', 10, 4.5, .2, .45, 5);
  spawnRing(new THREE.Vector3(wx, wy + .05, wz), '#bfe9ff', 1.4, .32);
  Sound.sfx('hit');
  if (dirX !== undefined) { w.group.position.x += dirX * .55; w.group.position.z += dirZ * .55; }
  if (w.hp <= 0) killWolf(w);
}
function killWolf(w) {
  w.alive = false; w.dying = .4; w.hb.spr.visible = false;
  const wx = w.group.position.x, wz = w.group.position.z, wy = worldHeight(wx, wz);
  spawnBurst(new THREE.Vector3(wx, wy + 1.2, wz), '#9fefff', 26, 7, .3, .9, 3);
  spawnRing(new THREE.Vector3(wx, wy + .05, wz), '#9fefff', 3.2, .55);
  Sound.sfx('blast');
  spawnEmberDrop(wx, wz);
  showToast('Il lupo cade: una brace d’argento brilla nella neve');
}

function doAttack() {
  if (!canAct() || player.attack > 0) return;
  player.attack = .36; Sound.sfx('swing');
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  for (const w of wolves) {
    if (!w.alive) continue;
    const dx = w.group.position.x - player.x, dz = w.group.position.z - player.z, d = Math.hypot(dx, dz) || .001;
    if (d < 3.7) { const dot = (dx * fx + dz * fz) / d; if (dot > 0.1 || d < 1.6) damageWolf(w, 36, fx, fz); }
  }
}

const projectiles = [];
function doCast() {
  if (!canAct() || player.spellCd > 0) return;
  if (state.quest === 2 && Math.hypot(player.x - SHRINE_POS.x, player.z - SHRINE_POS.z) < 9.2) { winGame(); return; }
  if (player.mp < 14) { showToast('Il Focus è troppo basso'); return; }
  player.mp -= 14; player.spellCd = .55; Sound.sfx('spell');
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const origin = new THREE.Vector3(player.x + fx * .9, worldHeight(player.x, player.z) + 1.75, player.z + fz * .9);
  const g = new THREE.Group(); g.position.copy(origin);
  addMesh(new THREE.SphereGeometry(.2, 10, 8), new THREE.MeshBasicMaterial({ color:'#c8fbff', fog:false }), 0, 0, 0, g, false, false);
  g.add(makeGlowSprite(glowTexCyan, '#8ff4ff', 1.9, .95));
  const l = new THREE.PointLight('#7feeff', 10, 9, 2); g.add(l);
  scene.add(g);
  projectiles.push({ group:g, vel:new THREE.Vector3(fx * 25, 0, fz * 25), life:1.15, trailT:0 });
  spawnBurst(origin, '#9fefff', 10, 3, .16, .35, 1);
}

function updateProjectiles(dt) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i]; pr.life -= dt;
    pr.group.position.addScaledVector(pr.vel, dt);
    pr.group.position.y = worldHeight(pr.group.position.x, pr.group.position.z) + 1.55;
    pr.trailT -= dt;
    if (pr.trailT <= 0) { pr.trailT = .055; spawnBurst(pr.group.position, '#7fe8ff', 2, .6, .15, .3, 0); }
    let hit = false;
    for (const w of wolves) {
      if (!w.alive) continue;
      const dx = w.group.position.x - pr.group.position.x, dz = w.group.position.z - pr.group.position.z;
      if (dx * dx + dz * dz < 2.4 * 2.4) {
        damageWolf(w, 34, pr.vel.x / 25, pr.vel.z / 25);
        spawnBurst(pr.group.position, '#bff5ff', 18, 6, .26, .6, 4);
        spawnRing(pr.group.position, '#9fefff', 2.6, .4); Sound.sfx('blast'); hit = true; break;
      }
    }
    if (hit || pr.life <= 0) {
      if (!hit) spawnRing(pr.group.position, '#8feaff', 1.6, .3);
      scene.remove(pr.group); projectiles.splice(i, 1);
    }
  }
}

function collectEmber(x, z) {
  state.embers = Math.min(3, state.embers + 1);
  const gy = worldHeight(x, z);
  spawnBurst(new THREE.Vector3(x, gy + 1.1, z), '#a6f6ff', 24, 5, .26, .8, 3);
  spawnRing(new THREE.Vector3(x, gy + .05, z), '#9ff3ff', 3.2, .6);
  Sound.sfx('pickup'); showToast(`Brace d’argento recuperata · ${state.embers}/3`);
  setQuest();
  if (state.embers === 1) narrator('La neve mormora', 'Una brace risponde al tuo richiamo. Le altre due ti attendono più a nord.');
  else if (state.embers === 2) narrator('La neve mormora', 'Ancora una. Il ghiaccio trattiene il fiato.');
  else { Sound.sfx('quest'); narrator('Eira, Custode della Valle', '«Tutte e tre! Ora raggiungi il Santuario a nord-est e pronuncia il Canto.»', 8000); }
}

function hurtPlayer(amount, fromX, fromZ) {
  if (state.gameOver || state.downed || player.invuln > 0) return;
  player.hp = Math.max(0, player.hp - amount); player.invuln = 1.0; player.lastHurt = state.time;
  flashHurt(); Sound.sfx('hurt');
  if (fromX !== undefined) {
    const dx = player.x - fromX, dz = player.z - fromZ, d = Math.hypot(dx, dz) || 1;
    const nx = player.x + dx / d * .55, nz = player.z + dz / d * .55;
    if (!blockedAt(nx, nz)) { player.x = nx; player.z = nz; }
  }
  if (player.hp <= 0) downPlayer();
}
function downPlayer() {
  state.downed = true; Sound.sfx('blast');
  openPanel('Sconfitta', 'La neve ti reclama', 'Il gelo ti avvolge, e per un istante non senti più nulla.\n\nPoi una voce attraversa la tormenta: è Eira. Quando riapri gli occhi sei di nuovo al Passo, con le braci che hai già raccolto ancora strette nella mano.\n\nI lupi superstiti sono tornati a cacciare.', 'RISVEGLIATI', () => {
    player.hp = 100; player.mp = 60; player.st = 100; player.x = START.x; player.z = START.z; player.yaw = Math.PI; camYaw = Math.PI; player.invuln = 1.6; player.attack = 0; player.spellCd = 0;
    state.downed = false;
    for (const w of wolves) {
      if (!w.alive) continue;
      w.hp = w.maxHp; w.aggro = false; w.hit = 0; w.hb.spr.visible = false; w.hb.last = -1;
      w.mats.body.emissiveIntensity = 0; w.mats.dark.emissiveIntensity = 0;
      w.group.position.set(w.spawn.x, worldHeight(w.spawn.x, w.spawn.z), w.spawn.z);
    }
    snapCamera(); showToast('Ti risvegli al Passo dei Pini');
  });
}

function winGame() {
  if (state.gameOver || state.quest !== 2) return;
  state.gameOver = true; state.quest = 3; state.embers = 3; state.victoryT = 0; setQuest();
  Sound.sfx('victory');
  const bx = SHRINE_POS.x, by = shrineFx.baseY, bz = SHRINE_POS.z;
  spawnRing(new THREE.Vector3(bx, by + 1.4, bz), '#ffe6a8', 12, 1.4);
  for (let i = 0; i < 4; i++) spawnBurst(new THREE.Vector3(bx, by + 4 + i, bz), i % 2 ? '#fff0bf' : '#a9f7ff', 30, 8 + i * 2, .32, 1.6, 1.5);
  setTimeout(() => { if (state.gameOver) spawnRing(new THREE.Vector3(bx, by + 1.4, bz), '#b9f7ff', 18, 1.8); }, 420);
  setTimeout(() => {
    openPanel('Epilogo', 'Il Canto sotto la Neve', 'Le tre braci si accendono come stelle. Il ghiaccio si scioglie in mille rivoli d’argento e l’aurora rossa si apre in una danza di luce.\n\nLa valle ricorda il tuo nome, viandante.\n\nFINE — Grazie per aver giocato a Frostfall.', 'RICOMINCIA', () => location.reload());
  }, 1500);
}

// ============================================================ simulation
function blockedAt(x, z) {
  for (const c of colliders) {
    const dx = x - c.x, dz = z - c.z, rr = c.r + .42;
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}

function updateWolves(dt) {
  for (const w of wolves) {
    const g = w.group;
    if (!w.alive) {
      if (g.visible) {
        w.dying -= dt; const k = clamp(w.dying / .4, 0, 1);
        g.scale.setScalar(w.baseScale * k); g.rotation.z = (1 - k) * 1.3;
        if (w.dying <= 0) g.visible = false;
      }
      continue;
    }
    if (w.hit > 0) {
      w.hit -= dt; const m = clamp(w.hit / .24, 0, 1);
      w.mats.body.emissiveIntensity = m * 1.1; w.mats.dark.emissiveIntensity = m * .65;
      if (w.hit <= 0) { w.mats.body.emissiveIntensity = 0; w.mats.dark.emissiveIntensity = 0; }
    }
    const dx = player.x - g.position.x, dz = player.z - g.position.z, d = Math.hypot(dx, dz);
    if (!w.aggro && d < 14.5 && !state.downed) { w.aggro = true; Sound.sfx('growl'); showToast('Un lupo del gelo ti ha fiutato'); }
    w.attackCd -= dt;
    let moving = false;
    if (w.aggro) {
      if (d > 2.15) {
        const sp = 4.3; g.position.x += dx / d * sp * dt; g.position.z += dz / d * sp * dt; moving = true;
      }
      w.targetYaw = Math.atan2(dx, dz);
      for (const c of colliders) {
        const cx = g.position.x - c.x, cz = g.position.z - c.z, cd = Math.hypot(cx, cz);
        if (cd < c.r + .75 && cd > .001) { g.position.x += cx / cd * (c.r + .75 - cd); g.position.z += cz / cd * (c.r + .75 - cd); }
      }
      if (d < 2.45 && w.attackCd <= 0) {
        w.attackCd = 1.25; w.lunge = .22; Sound.sfx('growl');
        hurtPlayer(10, g.position.x, g.position.z);
      }
    } else {
      w.wanderA += dt * .3;
      const tx = w.spawn.x + Math.sin(w.wanderA) * 2.8, tz = w.spawn.z + Math.cos(w.wanderA * .7) * 2.2;
      const sx = tx - g.position.x, sz = tz - g.position.z, sd = Math.hypot(sx, sz);
      if (sd > .35) { g.position.x += sx / sd * 1.1 * dt; g.position.z += sz / sd * 1.1 * dt; w.targetYaw = Math.atan2(sx, sz); moving = true; }
    }
    if (w.targetYaw !== undefined) g.rotation.y += Math.atan2(Math.sin(w.targetYaw - g.rotation.y), Math.cos(w.targetYaw - g.rotation.y)) * Math.min(1, dt * 7);
    g.position.y = worldHeight(g.position.x, g.position.z);
    w.phase += dt * (moving ? (w.aggro ? 11 : 5.2) : 1.6);
    const amp = moving ? (w.aggro ? .75 : .32) : .03;
    w.legs.forEach((lg, i) => { lg.rotation.x = Math.sin(w.phase + ((i === 0 || i === 3) ? 0 : Math.PI)) * amp; });
    w.head.rotation.x = Math.sin(w.phase * .5) * .06 - (w.aggro ? .06 : 0);
    w.tail.rotation.z = Math.sin(w.phase * .8) * .22;
    if (w.lunge > 0) { w.lunge -= dt; g.scale.setScalar(w.baseScale * (1.06 + Math.sin(clamp(w.lunge / .22, 0, 1) * Math.PI) * .15)); }
    else if (w.hit <= 0) g.scale.setScalar(w.baseScale);
  }
}

function simulate(dt) {
  const fwd = ((keys.has('w') || keys.has('arrowup')) ? 1 : 0) - ((keys.has('s') || keys.has('arrowdown')) ? 1 : 0) - stickInput.y;
  const right = ((keys.has('d') || keys.has('arrowright')) ? 1 : 0) - ((keys.has('a') || keys.has('arrowleft')) ? 1 : 0) + stickInput.x;
  let f = clamp(fwd, -1, 1), r = clamp(right, -1, 1); const mag = Math.hypot(f, r); if (mag > 1) { f /= mag; r /= mag; }
  const moving = mag > .07;
  const sprint = keys.has('shift') && moving && player.st > 1;
  const speed = (sprint ? 8.7 : 5.2) * (player.attack > 0 ? .5 : 1);
  if (moving) {
    const s = Math.sin(camYaw), c = Math.cos(camYaw);
    const fx = s * f - c * r, fz = c * f + s * r;
    const nx = player.x + fx * speed * dt, nz = player.z + fz * speed * dt;
    if (!blockedAt(nx, player.z)) player.x = clamp(nx, -235, 235);
    if (!blockedAt(player.x, nz)) player.z = clamp(nz, -235, 235);
    const targetYaw = Math.atan2(fx, fz);
    player.yaw += Math.atan2(Math.sin(targetYaw - player.yaw), Math.cos(targetYaw - player.yaw)) * Math.min(1, dt * 12);
  }
  if (sprint) player.st = Math.max(0, player.st - 17 * dt); else player.st = Math.min(100, player.st + (moving ? 9 : 15) * dt);
  player.mp = Math.min(60, player.mp + 4 * dt);
  if (state.time - player.lastHurt > 5 && player.hp > 0) player.hp = Math.min(100, player.hp + 3.5 * dt);
  if (player.attack > 0) player.attack = Math.max(0, player.attack - dt);
  if (player.spellCd > 0) player.spellCd = Math.max(0, player.spellCd - dt);
  if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

  // hero animation
  player.walkAmp += ((moving ? 1 : 0) - player.walkAmp) * Math.min(1, dt * 9);
  if (moving) player.walk += dt * (sprint ? 12.5 : 8.2);
  const sw = Math.sin(player.walk) * .62 * player.walkAmp, U = playerGroup.userData;
  U.legL.rotation.x = sw; U.legR.rotation.x = -sw;
  U.armL.rotation.x = -sw * .5; U.armR.rotation.x = sw * .45;
  if (player.attack > 0) {
    const p = 1 - player.attack / .36;
    U.sword.rotation.x = -.45 + .22 * Math.sin(p * Math.PI);
    U.sword.rotation.y = 1.0 - 2.1 * smooth(0, .72, p);
    U.slash.visible = true; U.slash.material.opacity = Math.sin(clamp(p, 0, 1) * Math.PI) * .8; U.slash.rotation.z = (p - .5) * 1.1;
  } else { U.sword.rotation.x = -.45; U.sword.rotation.y = .34; U.sword.rotation.z = 0; U.slash.visible = false; }
  const gy = worldHeight(player.x, player.z);
  playerGroup.position.set(player.x, gy + Math.abs(Math.sin(player.walk)) * .045 * player.walkAmp, player.z);
  playerGroup.rotation.y = player.yaw;

  // collect dropped embers
  for (let i = droppedEmbers.length - 1; i >= 0; i--) {
    const e = droppedEmbers[i];
    if (Math.hypot(player.x - e.x, player.z - e.z) < 2.3) { scene.remove(e.mesh); droppedEmbers.splice(i, 1); collectEmber(e.x, e.z); }
  }
  updateWolves(dt);
  updateProjectiles(dt);

  // Eira turns toward the wanderer
  if (Math.hypot(player.x - EIRA_POS.x, player.z - EIRA_POS.z) < 16) {
    const ty = Math.atan2(player.x - EIRA_POS.x, player.z - EIRA_POS.z);
    eiraGroup.rotation.y += Math.atan2(Math.sin(ty - eiraGroup.rotation.y), Math.cos(ty - eiraGroup.rotation.y)) * Math.min(1, dt * 3);
  }
}

// ============================================================ camera
const camWantPos = new THREE.Vector3(), camWantLook = new THREE.Vector3();
function desiredCamera() {
  const dist = isTouch ? 9.6 : 11.6;
  const gy = worldHeight(player.x, player.z);
  camWantLook.set(player.x, gy + 3.0, player.z);
  let d = dist * .3;
  for (let s = 0; s <= 7; s++) {
    const dd = dist * (1 - s * .085);
    const cx = player.x - Math.sin(camYaw) * dd, cz = player.z - Math.cos(camYaw) * dd;
    let blocked = false;
    for (const c of colliders) { if (Math.hypot(cx - c.x, cz - c.z) < c.r + .7) { blocked = true; break; } }
    if (!blocked) { d = dd; break; }
  }
  const px = player.x - Math.sin(camYaw) * d, pz = player.z - Math.cos(camYaw) * d;
  const py = Math.max(gy + 6.15, worldHeight(px, pz) + 1.5);
  camWantPos.set(px, py, pz);
}
function snapCamera() {
  desiredCamera(); camPos.copy(camWantPos); camLook.copy(camWantLook);
  camera.position.copy(camPos); camera.lookAt(camLook);
}
function updateCamera(dt) {
  desiredCamera();
  camPos.lerp(camWantPos, 1 - Math.exp(-dt * 9));
  camLook.lerp(camWantLook, 1 - Math.exp(-dt * 12));
  camera.position.copy(camPos); camera.lookAt(camLook);
  sky.position.set(camera.position.x, 0, camera.position.z);
  skyGroup.position.set(camera.position.x, 0, camera.position.z);
  skyGroup.rotation.y = state.time * .004;
}

// ============================================================ visual updates & minimap
const AUR_START = auroraMats.map(m => ({ a:m.uniforms.uColorA.value.clone(), b:m.uniforms.uColorB.value.clone(), o:m.uniforms.uOpacity.value }));
const AUR_END = [
  { a:new THREE.Color('#ffd27a'), b:new THREE.Color('#8ff6e4') },
  { a:new THREE.Color('#4ff0c0'), b:new THREE.Color('#ffe7a3') },
  { a:new THREE.Color('#ffc46b'), b:new THREE.Color('#ff9fc0') }
];
const SKY_START = { horizon:skyUniforms.horizon.value.clone(), mid:skyUniforms.mid.value.clone() };
const SKY_END = { horizon:new THREE.Color('#f4d5a6'), mid:new THREE.Color('#57849a') };
const SUN_START = sun.color.clone(), SUN_END = new THREE.Color('#ffe1ad');

function updateVisuals(dt) {
  const t = state.time;
  auroraMats.forEach(m => { m.uniforms.uTime.value = t; });
  // shrine heart-crystal
  const won = state.quest >= 3, q2 = state.quest === 2;
  shrineFx.core.rotation.y += dt * .6;
  shrineFx.core.position.y = 5.6 + Math.sin(t * 1.2) * .18;
  const pulse = 1 + Math.sin(t * 1.7) * .06;
  shrineFx.coreGlow.scale.setScalar((won ? 9.5 : q2 ? 7 : 6.2) * pulse);
  if (won) shrineFx.beam.material.opacity = .2 + .06 * Math.sin(t * 2.6) + .05 * clamp(state.victoryT, 0, 1);
  // Eira's staff
  const ec = eiraGroup.userData.crystal;
  ec.rotation.y += dt * 1.3; ec.position.y = 3.32 + Math.sin(t * 2) * .08;
  // floating embers
  for (const e of droppedEmbers) {
    e.phase += dt * 2.2;
    e.mesh.position.y = worldHeight(e.x, e.z) + 1.05 + Math.sin(e.phase) * .18;
    e.mesh.rotation.y += dt * 1.8;
    e.halo.material.opacity = .65 + Math.sin(e.phase * 1.6) * .25;
  }
  // victory: the sky answers
  if (state.victoryT >= 0) {
    state.victoryT = Math.min(1, state.victoryT + dt / 3.4);
    const k = smooth(0, 1, state.victoryT);
    auroraMats.forEach((m, i) => {
      m.uniforms.uColorA.value.lerpColors(AUR_START[i].a, AUR_END[i].a, k);
      m.uniforms.uColorB.value.lerpColors(AUR_START[i].b, AUR_END[i].b, k);
      m.uniforms.uOpacity.value = lerp(AUR_START[i].o, Math.min(.86, AUR_START[i].o + .24), k);
    });
    if (!state.skyDone) {
      skyUniforms.horizon.value.lerpColors(SKY_START.horizon, SKY_END.horizon, k);
      skyUniforms.mid.value.lerpColors(SKY_START.mid, SKY_END.mid, k);
      sun.color.lerpColors(SUN_START, SUN_END, k);
      if (state.victoryT >= 1) state.skyDone = true;
    }
  }
}

function updateSnow(dt) {
  const arr = snowPos, cx = camera.position.x, cz = camera.position.z, top = camera.position.y + 20, bottom = camera.position.y - 10;
  for (let i = 0; i < snowCount; i++) {
    arr[i * 3 + 1] -= snowVel[i] * dt;
    arr[i * 3] += (Math.sin(state.time * .7 + i) * .22 + .3) * dt;
    arr[i * 3 + 2] += Math.cos(state.time * .5 + i * .7) * .2 * dt;
    if (arr[i * 3 + 1] < bottom) arr[i * 3 + 1] = top + rand() * 4;
    if (arr[i * 3] < cx - 38) arr[i * 3] += 76; else if (arr[i * 3] > cx + 38) arr[i * 3] -= 76;
    if (arr[i * 3 + 2] < cz - 38) arr[i * 3 + 2] += 76; else if (arr[i * 3 + 2] > cz + 38) arr[i * 3 + 2] -= 76;
    // keep flakes away from the lens so they never look like giant squares
    if (Math.abs(arr[i * 3] - cx) < 2.4 && Math.abs(arr[i * 3 + 2] - cz) < 2.4 && arr[i * 3 + 1] < camera.position.y + 2.5 && arr[i * 3 + 1] > camera.position.y - 3.5) {
      arr[i * 3] += (rand() > .5 ? 1 : -1) * (4.5 + rand() * 3); arr[i * 3 + 2] += (rand() > .5 ? 1 : -1) * (4.5 + rand() * 3);
    }
  }
  snowGeo.attributes.position.needsUpdate = true;
}

const mctx = ui.map.getContext('2d');
const mapX = x => 14 + (x + 55) / 210 * 228;
const mapY = z => 12 + (58 - z) / 180 * 178;
function drawMap() {
  const c = mctx, W = 256, H = 202;
  c.clearRect(0, 0, W, H);
  const bg = c.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#102430'); bg.addColorStop(1, '#0b151d');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(180,205,210,.08)'; c.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    c.beginPath(); c.moveTo(W * i / 4, 0); c.lineTo(W * i / 4, H); c.stroke();
    c.beginPath(); c.moveTo(0, H * i / 4); c.lineTo(W, H * i / 4); c.stroke();
  }
  // trail
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = 'rgba(8,18,24,.92)'; c.lineWidth = 8; c.beginPath();
  pathSamples.forEach((p, i) => { const x = mapX(p.x), y = mapY(p.z); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
  c.strokeStyle = 'rgba(216,203,172,.78)'; c.lineWidth = 3.2; c.beginPath();
  pathSamples.forEach((p, i) => { const x = mapX(p.x), y = mapY(p.z); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke();
  // lore stones
  for (const l of loreStones) {
    c.fillStyle = l.read ? 'rgba(150,150,150,.55)' : 'rgba(197,150,235,.95)';
    c.beginPath(); c.arc(mapX(l.x), mapY(l.z), 3.2, 0, Math.PI * 2); c.fill();
  }
  // shrine
  { const x = mapX(SHRINE_POS.x), y = mapY(SHRINE_POS.z);
    c.strokeStyle = state.quest >= 2 ? '#ffe39a' : '#8cecf2'; c.lineWidth = 2.5; c.strokeRect(x - 6, y - 6, 12, 12);
    c.fillStyle = 'rgba(120,230,240,.35)'; c.fillRect(x - 3, y - 3, 6, 6); }
  // Eira
  if (state.quest <= 1) {
    const x = mapX(EIRA_POS.x), y = mapY(EIRA_POS.z);
    c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#8fe8ef'; c.fillRect(-4, -4, 8, 8); c.restore();
  }
  // wolves
  for (const w of wolves) {
    if (!w.alive) continue;
    const x = mapX(w.group.position.x), y = mapY(w.group.position.z);
    c.fillStyle = w.aggro ? '#ff7a5c' : '#d0544c';
    c.beginPath(); c.arc(x, y, w.aggro ? 5 : 4, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(20,10,10,.8)'; c.lineWidth = 1.5; c.stroke();
  }
  // dropped embers
  for (const e of droppedEmbers) {
    const x = mapX(e.x), y = mapY(e.z);
    c.fillStyle = '#9ff6ff'; c.beginPath(); c.arc(x, y, 4 + (.6 + Math.sin(state.time * 5 + e.phase) * .5), 0, Math.PI * 2); c.fill();
  }
  // wanderer arrow
  {
    const x = mapX(player.x), y = mapY(player.z), a = Math.atan2(Math.sin(player.yaw), -Math.cos(player.yaw));
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#f2d487'; c.strokeStyle = '#2a2010'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 4); c.lineTo(-6, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
  }
  // compass
  c.fillStyle = 'rgba(235,215,170,.88)'; c.font = 'bold 18px Georgia,serif'; c.textAlign = 'left'; c.fillText('N', 10, 24);
  c.strokeStyle = 'rgba(235,215,170,.65)'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(17, 31); c.lineTo(17, 46); c.moveTo(12, 37); c.lineTo(17, 31); c.lineTo(22, 37); c.stroke();
}

// ============================================================ boot & main loop
let lastT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (!lastT) lastT = now;
  const dt = Math.min(.05, Math.max(.001, (now - lastT) / 1000)); lastT = now;
  state.time += dt;
  const simActive = state.started && !panelOpen && !state.downed && !state.gameOver;
  if (simActive) simulate(dt);
  updateEffects(dt);
  updateVisuals(dt);
  updateSnow(dt);
  updatePrompt(nearestContext());
  updateCamera(dt);
  updateStats();
  drawMap();
  renderer.render(scene, camera);
}

const introText = 'Da tre notti l’aurora brucia di rosso sopra il Passo dei Pini.\nI lupi del gelo hanno inghiottito le Braci d’Argento, e senza il loro canto la valle sprofonderà nell’inverno eterno.\n\nSei un viandante senza nome. La Custode Eira ti attende al villaggio.';
function startGame() {
  if (state.started) return;
  state.started = true; Sound.init(); snapCamera(); setQuest();
  narrator('La neve mormora', 'Il Passo dei Pini è avanti a te. Eira ti attende accanto al sentiero.', 7000);
}

// ---- keyboard
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (panelOpen) {
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); closePanel(); }
    if (e.code === 'Space') e.preventDefault();
    return;
  }
  if (!state.started) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  keys.add(k);
  if (e.repeat) return;
  if (e.code === 'Space') doAttack();
  else if (e.code === 'KeyE') doInteract();
  else if (e.code === 'Digit1' || e.code === 'Numpad1' || e.code === 'KeyF') doCast();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); drag = null; resetStick(); });

// ---- mouse / touch camera drag
const dom = renderer.domElement;
dom.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  drag = { id:e.pointerId, x:e.clientX, y:e.clientY };
  try { dom.setPointerCapture(e.pointerId); } catch (_) {}
});
dom.addEventListener('pointermove', e => {
  if (drag && e.pointerId === drag.id) { camYaw -= (e.clientX - drag.x) * .0062; drag.x = e.clientX; drag.y = e.clientY; }
});
const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
dom.addEventListener('pointerup', endDrag); dom.addEventListener('pointercancel', endDrag);

// ---- virtual joystick
function resetStick() { stickInput = { x:0, y:0 }; ui.nub.style.transform = 'translate(0,0)'; }
function updateStick(e) {
  const r = ui.stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let x = (e.clientX - cx) / (r.width * .36), y = (e.clientY - cy) / (r.height * .36);
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  stickInput = { x, y };
  const max = r.width * .25; ui.nub.style.transform = `translate(${x * max}px,${y * max}px)`;
}
ui.stick.addEventListener('pointerdown', e => {
  e.preventDefault(); Sound.init();
  try { ui.stick.setPointerCapture(e.pointerId); } catch (_) {}
  ui.stick.dataset.pid = String(e.pointerId); updateStick(e);
});
ui.stick.addEventListener('pointermove', e => { if (ui.stick.dataset.pid === String(e.pointerId)) updateStick(e); });
const endStick = e => { if (ui.stick.dataset.pid === String(e.pointerId) || e.type === 'pointercancel') { delete ui.stick.dataset.pid; resetStick(); } };
ui.stick.addEventListener('pointerup', endStick); ui.stick.addEventListener('pointercancel', endStick); ui.stick.addEventListener('lostpointercapture', endStick);

// ---- action buttons
function bindAction(el, fn) {
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); Sound.init();
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    el.classList.add('down'); fn();
  });
  const up = () => el.classList.remove('down');
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
}
bindAction(ui.attack, doAttack); bindAction(ui.use, doInteract); bindAction(ui.cast, doCast);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive:false });
document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); drag = null; resetStick(); } });
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
});

// ---- debug / test hooks
window.__frostfall = {
  state, player, wolves, loreStones, droppedEmbers, shrineFx, pathSamples,
  start() { if (panelOpen) closePanel(); else if (!state.started) startGame(); },
  teleport(x, z) { player.x = x; player.z = z; playerGroup.position.set(x, worldHeight(x, z), z); snapCamera(); },
  face(yaw) { player.yaw = yaw; },
  setCamYaw(y) { camYaw = y; snapCamera(); },
  attack:doAttack, cast:doCast, interact:doInteract, context:nearestContext,
  closePanel, damageWolf, killWolf, worldHeight,
  snapshot() {
    return { quest:state.quest, embers:state.embers, hp:Math.round(player.hp), mp:Math.round(player.mp), st:Math.round(player.st),
      x:+player.x.toFixed(1), z:+player.z.toFixed(1), yaw:+player.yaw.toFixed(2), started:state.started, panelOpen, gameOver:state.gameOver,
      downed:state.downed, aliveWolves:wolves.filter(w => w.alive).length, droppedEmbers:droppedEmbers.length, loreRead:loreStones.filter(l => l.read).length,
      panelTitle:ui.ptitle.textContent, questText:ui.q.textContent };
  }
};

// ---- init
updateStats(); setQuest(); snapCamera();
requestAnimationFrame(loop);
openPanel('Frostfall · Racconto del Nord', 'Il Canto sotto la Neve', introText, 'INIZIA IL VIAGGIO', startGame);
