// Spin Spin Washer: put 1 to 5 things in a front-loading washer, pick 10 to 30
// seconds, and watch them tumble. Names, counting and a countdown are spoken.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- catalog
const CATS = [
  { id: 'animals', icon: 'dog' },
  { id: 'food', icon: 'apple' },
  { id: 'toys', icon: 'teddy bear' },
];
const CATALOG = [
  ['animals', 'dog', 'pets/animal-dog.glb'],
  ['animals', 'cat', 'pets/animal-cat.glb'],
  ['animals', 'cow', 'pets/animal-cow.glb'],
  ['animals', 'pig', 'pets/animal-pig.glb'],
  ['animals', 'bunny', 'pets/animal-bunny.glb'],
  ['animals', 'chick', 'pets/animal-chick.glb'],
  ['animals', 'elephant', 'pets/animal-elephant.glb'],
  ['animals', 'lion', 'pets/animal-lion.glb'],
  ['animals', 'monkey', 'pets/animal-monkey.glb'],
  ['animals', 'fish', 'pets/animal-fish.glb'],
  ['animals', 'penguin', 'pets/animal-penguin.glb'],
  ['animals', 'panda', 'pets/animal-panda.glb'],
  ['food', 'apple', 'food/apple.glb', 'sphere'],
  ['food', 'banana', 'cars/item-banana.glb'],
  ['food', 'carrot', 'food/carrot.glb'],
  ['food', 'orange', 'food/orange.glb', 'sphere'],
  ['food', 'pizza', 'food/pizza.glb'],
  ['food', 'donut', 'food/donut-sprinkles.glb'],
  ['food', 'cupcake', 'food/cupcake.glb'],
  ['food', 'ice cream', 'food/ice-cream.glb'],
  ['food', 'watermelon', 'food/watermelon.glb'],
  ['food', 'cheese', 'food/cheese.glb'],
  ['food', 'cookie', 'food/cookie-chocolate.glb'],
  ['food', 'burger', 'food/burger.glb'],
  ['toys', 'teddy bear', null],
  ['toys', 'ball', null, 'sphere'],
  ['toys', 'duck', null],
  ['toys', 'car', 'cars/vehicle-suv.glb'],
  ['toys', 'train', 'holiday/train-locomotive.glb'],
  ['toys', 'present', 'holiday/present-a-cube.glb'],
  ['toys', 'snowman', 'holiday/snowman.glb'],
  ['toys', 'sock', 'holiday/sock-red.glb'],
  ['toys', 'pillow', 'home/pillow.glb'],
  ['toys', 'books', 'home/books.glb'],
  ['toys', 'cup', 'food/mug.glb'],
  ['toys', 'cone', 'cars/item-cone.glb'],
].map(([cat, name, file, shape]) => ({ cat, name, file, shape: shape || 'box' }));

const MAX_ITEMS = 5;
const TIMES = [10, 15, 20, 25, 30];
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
  'twenty', 'twenty one', 'twenty two', 'twenty three', 'twenty four', 'twenty five', 'twenty six',
  'twenty seven', 'twenty eight', 'twenty nine', 'thirty'];
const DOT_COLORS = ['#ff5a5f', '#ff8a00', '#ffc800', '#2fbf5b', '#3aa0e8', '#9b5de5'];

// ---------------------------------------------------------------- settings
const opts = { voice: true, sound: true, countdown: true };
try { Object.assign(opts, JSON.parse(localStorage.getItem('spinspin-opts') || '{}')); } catch {}
const saveOpts = () => localStorage.setItem('spinspin-opts', JSON.stringify(opts));

// ---------------------------------------------------------------- speech
let voice = null;
function pickVoice() {
  const vs = speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const pref = ['Samantha', 'Karen', 'Moira', 'Tessa', 'Google US English', 'Microsoft Aria'];
  voice = pref.map((p) => vs.find((v) => v.name.includes(p))).find(Boolean)
    || vs.find((v) => v.lang === 'en-US') || vs[0] || null;
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}
// Recorded clips live in voice/ (named for the words they say; the calm countdown
// numbers are in voice/countdown/). A line with no clip is read by the device's voice.
const slug = (t) => t.toLowerCase().replace(/[^a-z\- ]/g, '').trim().replace(/\s+/g, '-');
const clipBytes = {}, clipBufs = {};
function clipKeys() {
  const keys = CATALOG.map((d) => slug(d.name));
  for (let n = 1; n <= 5; n++) {
    keys.push(WORDS[n], `${WORDS[n]}-${n === 1 ? 'thing' : 'things'}-in-the-washer`);
  }
  for (let n = 1; n <= 10; n++) keys.push('countdown/' + WORDS[n]);
  for (const T of TIMES) keys.push(slug(WORDS[T]) + '-seconds');
  keys.push('all-full', 'its-empty-now', 'go', 'all-done');
  return keys;
}
async function fetchClips() {
  await Promise.all(clipKeys().map(async (k) => {
    try {
      const r = await fetch(`voice/${k}.mp3`);
      if (r.ok) clipBytes[k] = await r.arrayBuffer();
    } catch {}
  }));
  if (audio.ctx) decodeClips();
}
function decodeClips() {
  for (const [k, bytes] of Object.entries(clipBytes)) {
    if (clipBufs[k] !== undefined) continue;
    clipBufs[k] = null;
    audio.ctx.decodeAudioData(bytes.slice(0), (buffer) => {
      // trim the silence at both ends so joined clips flow
      const d = buffer.getChannelData(0), th = 0.01, pad = Math.round(buffer.sampleRate * 0.03);
      let a = 0, b = d.length - 1;
      while (a < b && Math.abs(d[a]) < th) a++;
      while (b > a && Math.abs(d[b]) < th) b--;
      a = Math.max(0, a - pad); b = Math.min(d.length - 1, b + pad);
      clipBufs[k] = { buffer, start: a / buffer.sampleRate, dur: (b - a) / buffer.sampleRate };
    }, () => {});
  }
}

let speechQueue = [], speaking = false, speakToken = 0, curSource = null;
function say(text, { interrupt = false, clip = null } = {}) {
  if (!opts.voice) return;
  if (interrupt) {
    speechQueue = []; speakToken++; speaking = false;
    try { curSource?.stop(); } catch {}
    curSource = null;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  speechQueue.push({ text, clip: clip ?? slug(text) });
  if (!speaking) nextLine();
}
function nextLine() {
  const line = speechQueue.shift();
  if (!line) { speaking = false; return; }
  speaking = true;
  const tok = speakToken;
  let finished = false;
  const done = () => { if (finished) return; finished = true; if (tok === speakToken) nextLine(); };
  const c = clipBufs[line.clip];
  if (c && audio.ctx) {
    const src = audio.ctx.createBufferSource();
    src.buffer = c.buffer; src.connect(audio.voice);
    src.onended = done;
    src.start(0, c.start, c.dur);
    curSource = src;
    return;
  }
  if (!('speechSynthesis' in window)) { done(); return; }
  const u = new SpeechSynthesisUtterance(line.text);
  if (voice) u.voice = voice;
  u.lang = voice ? voice.lang : 'en-US';
  u.rate = 0.85; u.pitch = 1.15;
  u.onend = done; u.onerror = done;
  setTimeout(done, 600 + line.text.length * 120); // Safari sometimes never fires onend
  speechSynthesis.speak(u);
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- audio
const audio = {
  ctx: null, master: null, motor: null, noise: null,
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain(); this.master.gain.value = opts.sound ? 0.8 : 0;
    this.master.connect(ctx.destination);
    this.voice = ctx.createGain(); this.voice.gain.value = 1;   // voice ignores the Sounds switch
    this.voice.connect(ctx.destination);
    decodeClips();
    // noise buffer shared by thumps and water
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
    // motor hum: two detuned saws through a lowpass
    const mg = ctx.createGain(); mg.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 40;
    const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 80;
    o1.connect(lp); o2.connect(lp); lp.connect(mg); mg.connect(this.master);
    o1.start(); o2.start();
    this.motor = { gain: mg, lp, o1, o2 };
    // water swish: looping noise through a moving bandpass
    const ns = ctx.createBufferSource(); ns.buffer = buf; ns.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 500; bp.Q.value = 0.8;
    const wg = ctx.createGain(); wg.gain.value = 0;
    ns.connect(bp); bp.connect(wg); wg.connect(this.master); ns.start();
    this.water = { gain: wg, bp };
  },
  setSound(on) { if (this.master) this.master.gain.value = on ? 0.8 : 0; },
  drive(omega, water, t) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, w = Math.abs(omega);
    const m = this.motor;
    m.gain.gain.setTargetAtTime(w > 0.05 ? 0.05 + w * 0.012 : 0, now, 0.1);
    m.o1.frequency.setTargetAtTime(35 + w * 9, now, 0.1);
    m.o2.frequency.setTargetAtTime(70 + w * 18, now, 0.1);
    m.lp.frequency.setTargetAtTime(200 + w * 60, now, 0.1);
    const sw = water * Math.min(1, w / 2) * (0.6 + 0.4 * Math.sin(t * 3.3));
    this.water.gain.gain.setTargetAtTime(sw * 0.18, now, 0.08);
    this.water.bp.frequency.setTargetAtTime(400 + 300 * Math.sin(t * 2.1), now, 0.1);
  },
  tone(freq, dur, { type = 'sine', vol = 0.25, slide = 0, delay = 0 } = {}) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.05);
  },
  thump(vol, freq = 180) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t0, Math.random() * 1.5, 0.15);
  },
  boing() { this.tone(300, 0.35, { type: 'triangle', slide: 2.2, vol: 0.3 }); },
  whoop() { this.tone(700, 0.3, { type: 'triangle', slide: 0.45, vol: 0.25 }); },
  blip() { this.tone(880, 0.09, { vol: 0.15 }); },
  pop() { this.tone(1200, 0.12, { vol: 0.18, slide: 0.5 }); },
  door() { this.thump(0.6, 400); this.tone(160, 0.12, { type: 'square', vol: 0.05 }); },
  chime() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.9, { vol: 0.22, delay: i * 0.28 }));
    this.tone(1046.5, 1.4, { vol: 0.12, delay: 1.12 });
  },
};

// ---------------------------------------------------------------- renderer + scene
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.9;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#8fcdf2');
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
const LOOK = new THREE.Vector3(0, 0.3, 0);

scene.add(new THREE.HemisphereLight('#ffffff', '#9fb8c8', 0.7));
const sun = new THREE.DirectionalLight('#ffffff', 1.4);
sun.position.set(3, 6, 5);
scene.add(sun);
const drumLight = new THREE.PointLight('#fff6e0', 2.5, 4, 1.5);
drumLight.position.set(0, 0.7, 0.9);
scene.add(drumLight);

// ---------------------------------------------------------------- washer model
const R = 1.0;          // drum radius
const D = 1.1;          // drum depth (z from -D/2 to D/2)
const HOLE = 1.12;      // opening in the cabinet
const BODY_W = 2.9, BODY_H = 3.7, BODY_CY = 0.3, FRONT_Z = 0.75;

function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
const white = new THREE.MeshStandardMaterial({ color: '#f4f7fa', roughness: 0.35, metalness: 0.0 });
const chrome = new THREE.MeshStandardMaterial({ color: '#d8dde2', roughness: 0.15, metalness: 1.0 });
const rubber = new THREE.MeshStandardMaterial({ color: '#5d646b', roughness: 0.8 });
const grey = new THREE.MeshStandardMaterial({ color: '#c9d2da', roughness: 0.5 });

const washer = new THREE.Group();
scene.add(washer);
{
  // cabinet: a rounded rectangle with a round tunnel, extruded front to back
  const shape = roundedRect(BODY_W, BODY_H, 0.28);
  const hole = new THREE.Path(); hole.absarc(0, -BODY_CY, HOLE, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const depth = 2.0;
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 64 });
  const body = new THREE.Mesh(geo, white);
  body.position.set(0, BODY_CY, FRONT_Z - depth - 0.05);
  washer.add(body);
  // back cap behind the drum
  const back = new THREE.Mesh(new THREE.CircleGeometry(HOLE + 0.05, 48), rubber);
  back.position.set(0, 0, FRONT_Z - depth - 0.04);
  washer.add(back);
  // control panel strip
  const panel = new THREE.Mesh(new THREE.BoxGeometry(BODY_W - 0.2, 0.62, 0.06), grey);
  panel.position.set(0, BODY_CY + BODY_H / 2 - 0.45, FRONT_Z + 0.03);
  washer.add(panel);
  // soap drawer
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.06), white);
  drawer.position.set(-0.85, panel.position.y, FRONT_Z + 0.08);
  washer.add(drawer);
  const dh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.06, 0.05), grey);
  dh.position.set(-0.85, panel.position.y - 0.1, FRONT_Z + 0.13);
  washer.add(dh);
  // rubber gasket and chrome drum rim
  const gasket = new THREE.Mesh(new THREE.TorusGeometry(HOLE - 0.04, 0.09, 16, 64), rubber);
  gasket.position.set(0, 0, FRONT_Z - 0.02);
  washer.add(gasket);
  // feet and floor shadow
  for (const x of [-1.15, 1.15]) {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 16), rubber);
    foot.position.set(x, BODY_CY - BODY_H / 2 - 0.08, 0.4);
    washer.add(foot);
  }
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const g = sc.getContext('2d'), grad = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  grad.addColorStop(0, 'rgba(30,60,90,0.45)'); grad.addColorStop(1, 'rgba(30,60,90,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, BODY_CY - BODY_H / 2 - 0.139, -0.3);
  washer.add(shadow);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ color: '#d9c7a8', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = BODY_CY - BODY_H / 2 - 0.14;
  scene.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ color: '#8fcdf2', roughness: 1 }));
  wall.position.set(0, 8, -2.2);
  scene.add(wall);
}

// display: a canvas texture showing the time
const disp = document.createElement('canvas'); disp.width = 256; disp.height = 112;
const dispCtx = disp.getContext('2d');
const dispTex = new THREE.CanvasTexture(disp); dispTex.colorSpace = THREE.SRGBColorSpace;
const dispMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.36), new THREE.MeshBasicMaterial({ map: dispTex, toneMapped: false }));
dispMesh.position.set(0.88, BODY_CY + BODY_H / 2 - 0.45, FRONT_Z + 0.065);
washer.add(dispMesh);
let dispText = '';
function setDisplay(text, color = '#7dff9a') {
  if (text === dispText) return;
  dispText = text;
  dispCtx.fillStyle = '#18242e'; dispCtx.fillRect(0, 0, 256, 112);
  dispCtx.fillStyle = color; dispCtx.font = 'bold 80px ui-monospace, Menlo, monospace';
  dispCtx.textAlign = 'center'; dispCtx.textBaseline = 'middle';
  dispCtx.fillText(text, 128, 60);
  dispTex.needsUpdate = true;
}
setDisplay('--');

// knob that turns to the chosen time
const knob = new THREE.Group();
{
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.14, 32), chrome);
  k.rotation.x = Math.PI / 2;
  knob.add(k);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.03), new THREE.MeshStandardMaterial({ color: '#ff8a00' }));
  mark.position.set(0, 0.1, 0.08);
  knob.add(mark);
  knob.position.set(0.12, BODY_CY + BODY_H / 2 - 0.45, FRONT_Z + 0.1);
  washer.add(knob);
}
let knobTarget = 0;

// drum: stainless cylinder with dimples and three lifters, all rotating together
const drum = new THREE.Group();
washer.add(drum);
{
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#c3cbd2'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#8f99a3';
  for (let y = 12; y < 256; y += 24) for (let x = (y / 24) % 2 ? 12 : 24; x < 512; x += 24) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 1);
  const steel = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.6, roughness: 0.35, side: THREE.BackSide });
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R, R, D, 64, 1, true), steel);
  cyl.rotation.x = Math.PI / 2;
  drum.add(cyl);
  const backTex = tex.clone(); backTex.repeat.set(2, 2); backTex.needsUpdate = true;
  const backPlate = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshStandardMaterial({ map: backTex, metalness: 0.6, roughness: 0.35 }));
  backPlate.position.z = -D / 2;
  drum.add(backPlate);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.08, 32), chrome);
  hub.rotation.x = Math.PI / 2; hub.position.z = -D / 2 + 0.04;
  drum.add(hub);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.035, 12, 64), chrome);
  rim.position.z = D / 2;
  drum.add(rim);
  const lifterMat = new THREE.MeshStandardMaterial({ color: '#dfe5ea', metalness: 0.4, roughness: 0.3 });
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + i * (Math.PI * 2 / 3);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, D * 0.96), lifterMat);
    l.position.set(Math.cos(a) * (R - 0.1), Math.sin(a) * (R - 0.1), 0);
    l.rotation.z = a - Math.PI / 2;
    drum.add(l);
  }
}

// water: a tilted translucent box, clipped visually by the drum wall
const water = new THREE.Mesh(new THREE.BoxGeometry(2 * R, 1, D * 0.98),
  new THREE.MeshStandardMaterial({ color: '#58b7ff', transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false }));
water.renderOrder = 2;
washer.add(water);
let waterFill = 0; // 0 = empty, 1 = full

// door on a hinge at the left
const door = new THREE.Group();
door.position.set(-HOLE - 0.18, 0, FRONT_Z + 0.06);
washer.add(door);
{
  const cx = HOLE + 0.18;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(HOLE - 0.02, 0.13, 20, 72), chrome);
  ring.position.set(cx, 0, 0.05);
  door.add(ring);
  const inner = new THREE.Mesh(new THREE.TorusGeometry(HOLE - 0.15, 0.05, 12, 72), new THREE.MeshStandardMaterial({ color: '#2f3a44', roughness: 0.4 }));
  inner.position.set(cx, 0, 0.06);
  door.add(inner);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(2.2, 48, 12, 0, Math.PI * 2, 0, 0.5),
    new THREE.MeshPhysicalMaterial({ color: '#cfeeff', transparent: true, opacity: 0.16, roughness: 0.02, metalness: 0, clearcoat: 1, depthWrite: false }));
  glass.rotation.x = Math.PI / 2;
  glass.position.set(cx, 0, 0.06 - 2.2 * Math.cos(0.5));
  glass.renderOrder = 3;
  door.add(glass);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), chrome);
  handle.position.set(cx + HOLE + 0.08, 0, 0.12);
  door.add(handle);
}
const DOOR_OPEN = -1.72;
let doorAngle = DOOR_OPEN, doorTarget = DOOR_OPEN;
door.rotation.y = doorAngle;

// ---------------------------------------------------------------- physics
const GRAV = 18;
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAV, 0) });
world.solver.iterations = 14;
world.allowSleep = false;
const physMat = new CANNON.Material('m');
world.defaultContactMaterial = new CANNON.ContactMaterial(physMat, physMat, { friction: 0.45, restitution: 0.25 });

const drumBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, material: physMat });
{
  const N = 32, T = 0.4;
  const half = (R + T) * Math.tan(Math.PI / N) * 1.1;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const q = new CANNON.Quaternion(); q.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), a - Math.PI / 2);
    drumBody.addShape(new CANNON.Box(new CANNON.Vec3(half, T / 2, D / 2 + 0.3)),
      new CANNON.Vec3(Math.cos(a) * (R + T / 2), Math.sin(a) * (R + T / 2), 0), q);
  }
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + i * (Math.PI * 2 / 3);
    const q = new CANNON.Quaternion(); q.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), a - Math.PI / 2);
    drumBody.addShape(new CANNON.Box(new CANNON.Vec3(0.07, 0.13, D / 2)),
      new CANNON.Vec3(Math.cos(a) * (R - 0.1), Math.sin(a) * (R - 0.1), 0), q);
  }
  drumBody.addShape(new CANNON.Box(new CANNON.Vec3(R + 0.4, R + 0.4, 0.2)), new CANNON.Vec3(0, 0, -D / 2 - 0.2));
}
world.addBody(drumBody);
const doorBody = new CANNON.Body({ mass: 0, material: physMat });
doorBody.addShape(new CANNON.Box(new CANNON.Vec3(R + 0.4, R + 0.4, 0.2)), new CANNON.Vec3(0, 0, D / 2 + 0.2));
world.addBody(doorBody);

// ---------------------------------------------------------------- model loading
const ITEM_SIZE = 0.525;
function normalize(obj, size) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = size / Math.max(s.x, s.y, s.z);
  const inner = new THREE.Group(); inner.scale.setScalar(k);
  obj.position.sub(c); inner.add(obj);
  const g = new THREE.Group(); g.add(inner);
  return { group: g, half: s.multiplyScalar(k / 2) };
}
function makeBall() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d'), cols = ['#ff4d4d', '#ffffff', '#ffd23f', '#ffffff', '#3aa0e8', '#ffffff'];
  cols.forEach((col, i) => { g.fillStyle = col; g.fillRect(i * 256 / 6, 0, 256 / 6 + 1, 128); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 }));
}
function makeDuck() {
  const g = new THREE.Group();
  const yel = new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.4 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 18), yel);
  body.scale.set(1.15, 0.8, 0.95); g.add(body);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.35, 16), yel);
  tail.position.set(-0.55, 0.18, 0); tail.rotation.z = Math.PI / 2.6; g.add(tail);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), yel);
  head.position.set(0.32, 0.52, 0); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 16), new THREE.MeshStandardMaterial({ color: '#ff8a00', roughness: 0.5 }));
  beak.position.set(0.68, 0.48, 0); beak.rotation.z = -Math.PI / 2; beak.scale.z = 0.6; g.add(beak);
  const eyeM = new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.2 });
  for (const z of [-0.2, 0.2]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), eyeM);
    e.position.set(0.5, 0.62, z); g.add(e);
  }
  g.rotation.y = -Math.PI / 2; // face the camera
  const w = new THREE.Group(); w.add(g); return w;
}

function makeTeddy() {
  const g = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: '#a8703f', roughness: 0.9 });
  const light = new THREE.MeshStandardMaterial({ color: '#e8c79a', roughness: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.3 });
  const ball = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m;
  };
  ball(0.36, fur, 0, -0.1, 0, 1, 1.1, 0.9);           // body
  ball(0.22, light, 0, -0.12, 0.22, 1, 1.2, 0.5);     // tummy
  ball(0.3, fur, 0, 0.45, 0);                         // head
  ball(0.11, fur, -0.22, 0.68, 0); ball(0.11, fur, 0.22, 0.68, 0);       // ears
  ball(0.06, light, -0.22, 0.68, 0.06); ball(0.06, light, 0.22, 0.68, 0.06);
  ball(0.13, light, 0, 0.38, 0.24, 1, 0.8, 0.8);      // muzzle
  ball(0.05, dark, 0, 0.43, 0.35);                    // nose
  ball(0.04, dark, -0.11, 0.53, 0.26); ball(0.04, dark, 0.11, 0.53, 0.26); // eyes
  ball(0.12, fur, -0.37, 0.0, 0.05, 1, 1.5, 1); ball(0.12, fur, 0.37, 0.0, 0.05, 1, 1.5, 1);   // arms
  ball(0.14, fur, -0.2, -0.45, 0.12, 1, 1, 1.4); ball(0.14, fur, 0.2, -0.45, 0.12, 1, 1, 1.4); // legs
  return g;
}

async function loadCatalog(onProgress) {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(CATALOG.map(async (def) => {
    let obj;
    if (def.name === 'ball') obj = makeBall();
    else if (def.name === 'duck') obj = makeDuck();
    else if (def.name === 'teddy bear') obj = makeTeddy();
    else {
      const gltf = await loader.loadAsync('models/' + def.file);
      obj = gltf.scene;
    }
    obj.traverse((o) => {
      if (o.isMesh && o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of ms) {
          if (m.map) m.map.anisotropy = 4;
          // glTF defaults to fully metallic when a file leaves it out, which turns plain colors chalky
          if (!m.metalnessMap && !/metal/i.test(m.name)) m.metalness = 0;
          m.roughness = Math.max(m.roughness ?? 0.6, 0.45);
        }
      }
    });
    const { group, half } = normalize(obj, ITEM_SIZE);
    def.template = group; def.half = half;
    onProgress(++done / CATALOG.length);
  }));
}

function makeThumbs() {
  const size = 192;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(size, size); r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  s.environmentIntensity = 0.5;
  r.toneMappingExposure = 0.95;
  s.add(new THREE.HemisphereLight('#ffffff', '#8899aa', 0.9));
  const dl = new THREE.DirectionalLight('#ffffff', 1.6); dl.position.set(2, 4, 3); s.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 10);
  cam.position.set(0.55, 0.55, 1.25).multiplyScalar(1.05); cam.lookAt(0, 0, 0);
  for (const def of CATALOG) {
    const obj = def.template.clone();
    s.add(obj);
    r.render(s, cam);
    def.thumb = r.domElement.toDataURL('image/png');
    s.remove(obj);
  }
  pm.dispose(); r.dispose(); r.forceContextLoss?.();
}

// ---------------------------------------------------------------- items in the drum
const items = []; // { def, group, body, state, anim }
let removedCount = 0;
const tmpV = new THREE.Vector3();

function stageEdgePoint(el) {
  // a point in front of the washer, just off the stage edge nearest the tile
  const cr = canvas.getBoundingClientRect();
  let nx = 1.15, ny = 0.2;
  if (el) {
    const tr = el.getBoundingClientRect();
    nx = ((tr.left + tr.width / 2 - cr.left) / cr.width) * 2 - 1;
    ny = -(((tr.top + tr.height / 2 - cr.top) / cr.height) * 2 - 1);
    const m = Math.max(Math.abs(nx), Math.abs(ny));
    if (m > 1.1) { nx *= 1.1 / m; ny *= 1.1 / m; }
  }
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
  const t = (1.9 - ray.ray.origin.z) / ray.ray.direction.z;
  return ray.ray.origin.clone().addScaledVector(ray.ray.direction, t);
}

function bezier(a, b, c, t, out) {
  const u = 1 - t;
  return out.set(u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z);
}

function addItem(def, fromEl, fromPoint = null) {
  const group = def.template.clone();
  const from = fromPoint ? fromPoint.clone() : stageEdgePoint(fromEl);
  const to = new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.1 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3);
  const mid = fromPoint
    ? new THREE.Vector3((from.x + to.x) / 2, Math.max(from.y, to.y) + 0.3, (from.z + to.z) / 2 + 0.3) // dropped: a short hop in
    : new THREE.Vector3((from.x + to.x) / 2 * 0.3, 1.1, 1.6);
  group.position.copy(from);
  washer.add(group);
  const it = { def, group, body: null, state: 'flyin',
    anim: { t: 0, dur: 0.7, from, mid, to, spin: new THREE.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3) } };
  items.push(it);
  return it;
}

function makeBody(it) {
  const h = it.def.half;
  const body = new CANNON.Body({ mass: 1, material: physMat, linearDamping: 0.08, angularDamping: 0.12 });
  if (it.def.shape === 'sphere') body.addShape(new CANNON.Sphere(Math.max(h.x, h.y, h.z) * 0.95));
  else body.addShape(new CANNON.Box(new CANNON.Vec3(Math.max(h.x * 0.92, 0.08), Math.max(h.y * 0.92, 0.08), Math.max(h.z * 0.92, 0.08))));
  body.position.set(it.group.position.x, it.group.position.y, it.group.position.z);
  body.quaternion.set(it.group.quaternion.x, it.group.quaternion.y, it.group.quaternion.z, it.group.quaternion.w);
  body.velocity.set(0, -1, -0.5);
  body.addEventListener('collide', (e) => {
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (v > 1.2) bonk(v);
  });
  world.addBody(body);
  it.body = body;
}
let lastBonk = 0;
function bonk(v) {
  const now = performance.now();
  if (now - lastBonk < 70) return;
  lastBonk = now;
  audio.thump(Math.min(0.5, v * 0.06), 140 + Math.random() * 120);
}

function takeOut(it) {
  if (it.body) { world.removeBody(it.body); it.body = null; }
  const from = it.group.position.clone();
  const to = stageEdgePoint($('slots'));
  const mid = new THREE.Vector3(from.x * 0.5 + 0.4, 1.2, 1.8);
  it.state = 'flyout';
  it.anim = { t: 0, dur: 0.6, from, mid, to, spin: new THREE.Vector3(2, 4, 1) };
}

function updateItems(dt) {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (it.state === 'flyin' || it.state === 'flyout') {
      const a = it.anim;
      a.t = Math.min(1, a.t + dt / a.dur);
      const e = it.state === 'flyin' ? 1 - Math.pow(1 - a.t, 2) : a.t * a.t;
      bezier(a.from, a.mid, a.to, e, it.group.position);
      it.group.rotation.x += a.spin.x * dt; it.group.rotation.y += a.spin.y * dt; it.group.rotation.z += a.spin.z * dt;
      if (it.state === 'flyout') it.group.scale.setScalar(1 - 0.6 * a.t);
      if (a.t >= 1) {
        if (it.state === 'flyin') { it.state = 'in'; makeBody(it); audio.thump(0.35, 220); }
        else { washer.remove(it.group); items.splice(i, 1); }
      }
    } else if (it.state === 'held') {
      it.anim.t += dt;
      it.group.position.lerp(it.anim.target, Math.min(1, dt * 18));
      it.group.scale.setScalar(it.group.scale.x + (1.2 - it.group.scale.x) * Math.min(1, dt * 10));
      it.group.rotation.z = Math.sin(it.anim.t * 7) * 0.12;
    } else if (it.state === 'in') {
      const b = it.body;
      // keep things inside if the solver ever pushes something through a wall
      const rr = Math.hypot(b.position.x, b.position.y);
      if (rr > R - 0.05 || Math.abs(b.position.z) > D / 2) {
        b.position.set(0, 0, 0); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
      }
      it.group.position.set(b.position.x, b.position.y, b.position.z);
      it.group.quaternion.set(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
    }
  }
}

// buoyancy and water drag, so things float and tumble softly while there is water
world.addEventListener('preStep', () => {
  if (waterFill <= 0.01) return;
  const level = waterLevel();
  for (const it of items) {
    const b = it.body;
    if (!b) continue;
    const depth = level - b.position.y;
    if (depth > -0.15) {
      const sub = Math.min(1, (depth + 0.15) / 0.3);
      b.force.y += GRAV * b.mass * 0.6 * sub;
      b.force.x -= b.velocity.x * 1.2 * sub; b.force.y -= b.velocity.y * 1.2 * sub; b.force.z -= b.velocity.z * 1.2 * sub;
    }
  }
});
function waterLevel() { return -R + 0.05 + 0.55 * waterFill; }

// ---------------------------------------------------------------- wash program
// angular speed (rad/s) over the wash: tumble one way, tumble back, spin fast, stop
const W_TUMBLE = 2.9, W_SPIN = 11;
let program = [];
function buildProgram(T) {
  program = [[0, 0], [0.8, W_TUMBLE], [0.35 * T - 0.4, W_TUMBLE], [0.35 * T, 0], [0.35 * T + 0.5, -W_TUMBLE],
    [0.65 * T, -W_TUMBLE], [0.65 * T + 1.0, -W_SPIN], [T - 2.4, -W_SPIN], [T - 0.4, 0], [T + 100, 0]];
}
function omegaAt(t) {
  for (let i = 1; i < program.length; i++) {
    const [t1, w1] = program[i], [t0, w0] = program[i - 1];
    if (t <= t1) { const k = (t - t0) / Math.max(1e-6, t1 - t0), s = k * k * (3 - 2 * k); return w0 + (w1 - w0) * s; }
  }
  return 0;
}
function waterAt(t, T) {
  const fill = Math.min(1, t / 1.2);
  const drainStart = 0.65 * T, drain = Math.min(1, Math.max(0, (t - drainStart) / 1.2));
  return fill * (1 - drain);
}

// ---------------------------------------------------------------- UI
const slotsEl = $('slots');
for (let i = 0; i < MAX_ITEMS; i++) {
  const s = document.createElement('div');
  s.className = 'slot';
  s.innerHTML = `<span class="n">${i + 1}</span>`;
  slotsEl.appendChild(s);
}
function renderSlots(list) {
  [...slotsEl.children].forEach((s, i) => {
    const def = list[i];
    const img = s.querySelector('img');
    if (def) {
      if (!img || img.dataset.name !== def.name) {
        img?.remove();
        const im = document.createElement('img'); im.src = def.thumb; im.dataset.name = def.name; im.alt = def.name;
        s.prepend(im);
      }
      s.classList.add('full');
    } else { img?.remove(); s.classList.remove('full'); }
  });
}
function popSlot(i) {
  const s = slotsEl.children[i];
  if (!s) return;
  s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop');
}
const bignum = $('bignum');
function showBig(n, color = '#ff8a00') {
  bignum.textContent = n; bignum.style.color = color;
  bignum.classList.remove('show'); void bignum.offsetWidth; bignum.classList.add('show');
}

let curCat = 'animals';
function buildTabs() {
  const tabs = $('tabs');
  for (const c of CATS) {
    const b = document.createElement('button');
    b.className = 'tab'; b.dataset.cat = c.id;
    b.innerHTML = `<img src="${CATALOG.find((d) => d.name === c.icon).thumb}" alt="${c.id}">`;
    b.addEventListener('click', () => { audio.blip(); curCat = c.id; buildGrid(); });
    tabs.appendChild(b);
  }
}
function buildGrid() {
  for (const t of $('tabs').children) t.classList.toggle('on', t.dataset.cat === curCat);
  const grid = $('grid');
  grid.innerHTML = '';
  for (const def of CATALOG.filter((d) => d.cat === curCat)) {
    const b = document.createElement('button');
    b.className = 'tile';
    b.innerHTML = `<img src="${def.thumb}" alt="${def.name}">`;
    b.addEventListener('pointerdown', (ev) => startTileDrag(ev, def, b));
    b.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') onPick(def, b); });
    grid.appendChild(b);
  }
  refreshLoadUI();
}
const inDrum = () => items.filter((it) => it.state === 'flyin' || it.state === 'in' || it.state === 'held');
function refreshLoadUI() {
  const n = inDrum().length;
  for (const t of $('grid').children) t.disabled = n >= MAX_ITEMS;
  $('btn-close').disabled = n === 0;
  if (phase === 'load') renderSlots(inDrum().map((it) => it.def));
}

function buildTimes() {
  const el = $('times');
  for (const T of TIMES) {
    const b = document.createElement('button');
    b.className = 'time'; b.dataset.t = T;
    b.innerHTML = `<span class="lbl">${T}</span><span class="bar" style="width:${(T / 30) * 70}%"></span>`;
    b.addEventListener('click', () => { audio.blip(); setTime(T, true); });
    el.appendChild(b);
  }
}
let washT = null; // no time is picked until he taps one, every cycle
function setTime(T, speak) {
  washT = T;
  for (const b of $('times').children) b.classList.toggle('on', +b.dataset.t === T);
  $('btn-start').disabled = T == null;
  if (T == null) { knobTarget = 0.6; setDisplay('--'); return; }
  knobTarget = -((T - 10) / 20) * Math.PI * 1.2;
  setDisplay('0:' + String(T).padStart(2, '0'));
  if (speak) say(`${cap(WORDS[T])} seconds.`, { interrupt: true });
}

function buildDots(T) {
  const el = $('dots'); el.innerHTML = '';
  for (let r = 0; r < T / 5; r++) {
    const row = document.createElement('div'); row.className = 'drow';
    for (let i = 0; i < 5; i++) {
      const d = document.createElement('div'); d.className = 'dot';
      d.style.background = DOT_COLORS[r % DOT_COLORS.length];
      row.appendChild(d);
    }
    el.appendChild(row);
  }
}
function setDots(remaining) {
  const dots = [...$('dots').querySelectorAll('.dot')];
  dots.forEach((d, i) => d.classList.toggle('gone', i >= remaining));
}

// ---------------------------------------------------------------- phases
let phase = 'start';
let washTime = 0, lastShown = -1;
function showPage(id) {
  for (const p of document.querySelectorAll('.page')) p.classList.toggle('on', p.id === id);
}
function setPhase(p) {
  phase = p;
  if (p === 'load') {
    showPage('p-load'); doorTarget = DOOR_OPEN; refreshLoadUI(); setDisplay('--');
  } else if (p === 'timer') {
    showPage('p-timer'); doorTarget = 0; renderSlots(inDrum().map((it) => it.def)); setTime(null, false);
  } else if (p === 'wash') {
    showPage('p-wash'); doorTarget = 0;
    washTime = 0; lastShown = washT; buildProgram(washT); buildDots(washT); setDots(washT);
    $('remain').textContent = washT;
    requestWakeLock();
  } else if (p === 'unload') {
    showPage('p-unload'); doorTarget = DOOR_OPEN; removedCount = 0; renderSlots([]);
    $('btn-again').disabled = false;
  }
}

function onPick(def, tile, fromPoint = null) {
  if (phase !== 'load') return;
  const n = inDrum().length;
  if (n >= MAX_ITEMS) return;
  audio.init();
  audio.boing();
  addItem(def, tile, fromPoint);
  const count = n + 1;
  refreshLoadUI();
  popSlot(count - 1);
  say(`${cap(def.name)}!`, { interrupt: true });
  if (count === MAX_ITEMS) say('All full!');
}

function pickItemAt(ev) {
  const r = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  const candidates = items.filter((it) => it.state === 'in');
  if (!candidates.length) return null;
  const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(candidates.map((it) => it.group), true)[0];
  if (hit) return candidates.find((it) => { let o = hit.object; while (o) { if (o === it.group) return true; o = o.parent; } return false; });
  // forgiving: anywhere in the door opening picks the nearest thing on screen
  const c = new THREE.Vector3(0, 0, FRONT_Z).project(camera), e = new THREE.Vector3(HOLE, 0, FRONT_Z).project(camera);
  const dx = (ndc.x - c.x) * r.width, dy = (ndc.y - c.y) * r.height, rad = (e.x - c.x) * r.width;
  if (Math.hypot(dx, dy) > rad * 1.1) return null;
  let best = null, bd = Infinity;
  for (const it of candidates) {
    const p = it.group.position.clone().project(camera);
    const d = Math.hypot((p.x - ndc.x) * r.width, (p.y - ndc.y) * r.height);
    if (d < bd) { bd = d; best = it; }
  }
  return best;
}

// ---------------------------------------------------------------- dragging
// A tap still works everywhere. Dragging a tile onto the washer puts it in; dragging
// something out of the drum and letting go outside the door takes it out (letting go
// inside the door drops it back in). One finger at a time.
const DRAG_START_PX = 12;
let drag = null; // { kind: 'tile' | 'item', id, x0, y0, moved, def, tile, it, ghost }

function ndcAt(x, y) {
  const r = canvas.getBoundingClientRect();
  return new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
}
function overStage(x, y) {
  const r = canvas.getBoundingClientRect();
  return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
}
function overDoorHole(x, y) {
  // inside the round door opening on screen (a little generous)
  const r = canvas.getBoundingClientRect(), ndc = ndcAt(x, y);
  const c = new THREE.Vector3(0, 0, FRONT_Z).project(camera), e = new THREE.Vector3(HOLE, 0, FRONT_Z).project(camera);
  const dx = (ndc.x - c.x) * r.width, dy = (ndc.y - c.y) * r.height, rad = (e.x - c.x) * r.width;
  return Math.hypot(dx, dy) <= rad * 1.1;
}
const dragRay = new THREE.Raycaster();
function worldAt(x, y, z) {
  // the point on the plane at depth z under the finger (kept to the stage)
  const ndc = ndcAt(x, y);
  ndc.x = THREE.MathUtils.clamp(ndc.x, -0.85, 0.85); ndc.y = THREE.MathUtils.clamp(ndc.y, -0.85, 0.85);
  dragRay.setFromCamera(ndc, camera);
  const o = dragRay.ray.origin, d = dragRay.ray.direction;
  return o.clone().addScaledVector(d, (z - o.z) / d.z);
}

// --- dragging a tile into the washer
function startTileDrag(ev, def, tile) {
  if (drag || phase !== 'load' || tile.disabled) return;
  drag = { kind: 'tile', id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, moved: false, def, tile, ghost: null };
}
function moveTileDrag(ev) {
  if (!drag.moved) {
    if (Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < DRAG_START_PX) return;
    drag.moved = true;
    audio.blip();
    const tr = drag.tile.getBoundingClientRect();
    drag.ghost = makeGhost(drag.def.thumb, Math.min(tr.width, tr.height) * 1.1);
    drag.tile.classList.add('lifted');
  }
  drag.ghost.style.left = ev.clientX + 'px'; drag.ghost.style.top = ev.clientY + 'px';
  drag.ghost.classList.toggle('over', overStage(ev.clientX, ev.clientY));
}
function endTileDrag(ev, cancelled) {
  const { def, tile, ghost } = drag;
  tile.classList.remove('lifted');
  if (!drag.moved) { if (!cancelled) onPick(def, tile); return; }
  if (!cancelled && phase === 'load' && overStage(ev.clientX, ev.clientY) && inDrum().length < MAX_ITEMS) {
    ghost.remove();
    onPick(def, tile, worldAt(ev.clientX, ev.clientY, FRONT_Z + 0.6));
  } else {
    // not dropped on the washer: float back to its tile
    const tr = tile.getBoundingClientRect();
    ghost.classList.remove('over'); ghost.classList.add('back');
    ghost.style.left = tr.left + tr.width / 2 + 'px'; ghost.style.top = tr.top + tr.height / 2 + 'px';
    setTimeout(() => ghost.remove(), 300);
  }
}

// --- dragging something out of the drum
const HELD_Z = FRONT_Z + 0.35;
canvas.addEventListener('pointerdown', (ev) => {
  audio.init();
  if (drag || (phase !== 'load' && phase !== 'unload')) return;
  if (Math.abs(doorAngle - DOOR_OPEN) > 0.2) return;
  const it = pickItemAt(ev);
  if (!it) return;
  drag = { kind: 'item', id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, moved: false, it };
});
function moveItemDrag(ev) {
  const it = drag.it;
  if (!drag.moved) {
    if (Math.hypot(ev.clientX - drag.x0, ev.clientY - drag.y0) < DRAG_START_PX) return;
    if (it.state !== 'in') { drag = null; return; }
    drag.moved = true;
    if (it.body) { world.removeBody(it.body); it.body = null; }
    it.state = 'held';
    it.anim = { target: it.group.position.clone(), t: 0 };
    audio.whoop();
    say(`${cap(it.def.name)}!`, { interrupt: true });
  }
  it.anim.target.copy(worldAt(ev.clientX, ev.clientY, HELD_Z));
  // over the menu the 3D thing can't follow, so its picture does
  const off = !overStage(ev.clientX, ev.clientY);
  if (off && !drag.ghost) drag.ghost = makeGhost(it.def.thumb, ghostSize());
  if (drag.ghost) {
    drag.ghost.style.display = off ? '' : 'none';
    drag.ghost.style.left = ev.clientX + 'px'; drag.ghost.style.top = ev.clientY + 'px';
  }
  if (off && it.group.visible) audio.blip();
  it.group.visible = !off;
}
function makeGhost(src, size) {
  const g = document.createElement('img');
  g.className = 'ghost'; g.src = src; g.alt = '';
  g.style.width = g.style.height = Math.round(size) + 'px';
  document.body.appendChild(g);
  return g;
}
function ghostSize() {
  const t = $('grid').querySelector('.tile');
  if (!t) return Math.min(innerWidth, innerHeight) * 0.15;
  const r = t.getBoundingClientRect();
  return Math.min(r.width, r.height) * 1.1;
}
function flyGhostTo(g, el) {
  // the picture glides into place in the menu and fades
  g.classList.add('home');
  if (el) {
    const r = el.getBoundingClientRect();
    g.style.left = r.left + r.width / 2 + 'px'; g.style.top = r.top + r.height / 2 + 'px';
  }
  setTimeout(() => g.remove(), 450);
}
function endItemDrag(ev, cancelled) {
  const it = drag.it;
  if (!drag.moved) {
    if (!cancelled && it.state === 'in' && (phase === 'load' || phase === 'unload')) { audio.whoop(); takeOut(it); afterTakeOut(it, true); }
    return;
  }
  const ghost = drag.ghost;
  if (it.state !== 'held') { ghost?.remove(); return; }
  const live = !cancelled && (phase === 'load' || phase === 'unload');
  if (live && ghost && !overStage(ev.clientX, ev.clientY)) {
    // let go over the menu: it goes straight there from the finger
    washer.remove(it.group);
    items.splice(items.indexOf(it), 1);
    audio.whoop();
    const wasLoad = phase === 'load';
    afterTakeOut(it, false);
    const target = wasLoad
      ? [...$('grid').children].find((b) => b.querySelector('img')?.alt === it.def.name)
      : slotsEl.children[removedCount - 1];
    flyGhostTo(ghost, target);
    return;
  }
  ghost?.remove();
  it.group.visible = true;
  if (live && !overDoorHole(ev.clientX, ev.clientY)) { audio.whoop(); takeOut(it); afterTakeOut(it, false); }
  else dropBackIn(it);
}
function dropBackIn(it) {
  // let go inside the door: it falls back into the drum
  const p = it.group.position;
  const rr = Math.hypot(p.x, p.y), lim = R - 0.35;
  if (rr > lim) { p.x *= lim / rr; p.y *= lim / rr; }
  p.z = 0.15;
  it.group.scale.setScalar(1);
  it.state = 'in';
  makeBody(it);
  it.body.velocity.set(0, -0.5, -0.3);
  refreshLoadUI();
}

function afterTakeOut(it, sayName) {
  if (phase === 'load') {
    const n = inDrum().length;
    refreshLoadUI();
    if (sayName) say(`${cap(it.def.name)}!`, { interrupt: true });
    if (!n) say("It's empty now!", { clip: 'its-empty-now' });
  } else {
    removedCount++;
    const list = [...slotsEl.querySelectorAll('img')].map((im) => CATALOG.find((d) => d.name === im.dataset.name));
    list.push(it.def);
    renderSlots(list);
    popSlot(removedCount - 1);
    showBig(removedCount);
    if (sayName) say(`${cap(it.def.name)}!`, { interrupt: true });
    say(`${cap(WORDS[removedCount])}!`);
    if (!inDrum().length) {
      $('btn-again').disabled = true;
      setTimeout(() => {
        say(`${cap(WORDS[removedCount])} things. All out!`);
        setTimeout(() => { if (phase === 'unload') setPhase('load'); }, 2200);
      }, 1400);
    }
  }
}

window.addEventListener('pointermove', (ev) => {
  if (!drag || ev.pointerId !== drag.id) return;
  if (drag.kind === 'tile') moveTileDrag(ev); else moveItemDrag(ev);
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag;
    if (d.kind === 'tile') endTileDrag(ev, type === 'pointercancel'); else endItemDrag(ev, type === 'pointercancel');
    if (drag === d) drag = null;
  });
}

$('btn-close').addEventListener('click', () => {
  if (phase !== 'load' || !inDrum().length) return;
  if (items.some((it) => it.state !== 'in')) return; // wait until everything has landed
  audio.init(); audio.door();
  const n = inDrum().length;
  say(`${cap(WORDS[n])} ${n === 1 ? 'thing' : 'things'} in the washer. How long?`,
    { interrupt: true, clip: `${WORDS[n]}-${n === 1 ? 'thing' : 'things'}-in-the-washer` });
  setPhase('timer');
});
$('btn-back').addEventListener('click', () => { audio.door(); setPhase('load'); });
$('btn-start').addEventListener('click', () => {
  if (phase !== 'timer' || washT == null) return;
  audio.init(); audio.blip();
  say('Go!', { interrupt: true });
  setPhase('wash');
});
$('btn-again').addEventListener('click', () => {
  if (phase !== 'unload' || !inDrum().length) return;
  if (items.some((it) => it.state === 'held')) return;
  audio.door();
  say('Again!', { interrupt: true });
  setPhase('timer');
});

function finishWash() {
  setPhase('done');
  setDisplay('END', '#ffd23f');
  audio.chime();
  say('All done!', { interrupt: true });
  releaseWakeLock();
  setTimeout(() => {
    audio.door();
    setPhase('load');
  }, 1800);
}

function updateWash(dt) {
  washTime += dt;
  const remaining = Math.max(0, Math.ceil(washT - washTime - 1e-6));
  if (remaining !== lastShown) {
    lastShown = remaining;
    $('remain').textContent = remaining;
    setDots(remaining);
    setDisplay('0:' + String(remaining).padStart(2, '0'));
    if (remaining > 0) {
      if (opts.countdown && remaining <= 10) say(cap(WORDS[remaining]) + '.', { interrupt: true, clip: 'countdown/' + WORDS[remaining] });
      else if (opts.countdown && remaining % 10 === 0) say(`${cap(WORDS[remaining])} seconds.`, { interrupt: true });
    }
  }
  if (washTime >= washT) finishWash();
}

// ---------------------------------------------------------------- wake lock
let wakeLock = null;
async function requestWakeLock() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch {} }
function releaseWakeLock() { try { wakeLock?.release(); } catch {} wakeLock = null; }

// ---------------------------------------------------------------- settings (press and hold the gear)
{
  const gear = $('gear');
  let holdTimer = null;
  gear.addEventListener('pointerdown', () => {
    gear.classList.add('hold');
    holdTimer = setTimeout(() => { $('settings').classList.add('on'); gear.classList.remove('hold'); }, 1500);
  });
  const cancel = () => { clearTimeout(holdTimer); gear.classList.remove('hold'); };
  gear.addEventListener('pointerup', cancel); gear.addEventListener('pointerleave', cancel);
  for (const k of ['voice', 'sound', 'countdown']) {
    const cb = $('opt-' + k); cb.checked = opts[k];
    cb.addEventListener('change', () => { opts[k] = cb.checked; saveOpts(); if (k === 'sound') audio.setSound(cb.checked); });
  }
  $('btn-settings-close').addEventListener('click', () => $('settings').classList.remove('on'));
}

// ---------------------------------------------------------------- layout + loop
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // fit the cabinet (plus room for the open door) in view
  const fitH = 4.3, fitW = 4.2;
  const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = Math.max(fitH / 2 / vt, fitW / 2 / (vt * camera.aspect));
  camera.position.set(0, LOOK.y + 0.35, dist + 0.5);
  camera.lookAt(0, LOOK.y, 0);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
window.addEventListener('orientationchange', () => setTimeout(resize, 300));

let last = performance.now(), simT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  simT += dt;
  let omega = 0;
  if (phase === 'wash') {
    updateWash(dt);
    omega = omegaAt(washTime);
    waterFill = waterAt(washTime, washT);
  } else {
    waterFill = Math.max(0, waterFill - dt);
  }
  drumBody.angularVelocity.set(0, 0, omega);
  world.step(1 / 180, dt, 12);
  drum.quaternion.set(drumBody.quaternion.x, drumBody.quaternion.y, drumBody.quaternion.z, drumBody.quaternion.w);
  updateItems(dt);

  // door swing
  doorAngle += (doorTarget - doorAngle) * Math.min(1, dt * 6);
  door.rotation.y = doorAngle;
  knob.rotation.z += (knobTarget - knob.rotation.z) * Math.min(1, dt * 8);

  // water surface: tilts with the drum, bobs a little
  const lvl = waterLevel(), bottom = -R - 0.05;
  water.visible = waterFill > 0.01;
  water.scale.y = Math.max(0.001, lvl - bottom);
  water.position.set(0, (lvl + bottom) / 2, 0);
  water.rotation.z = THREE.MathUtils.clamp(omega * 0.06, -0.3, 0.3) + Math.sin(simT * 2.7) * 0.03;

  // a gentle shake during the fast spin
  const shake = Math.max(0, Math.abs(omega) - 6) * 0.0016;
  washer.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0);

  audio.drive(omega, waterFill, simT);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- boot
async function boot() {
  resize();
  await loadCatalog((f) => { $('bar').style.width = Math.round(f * 100) + '%'; });
  makeThumbs();
  buildTabs(); buildGrid(); buildTimes(); setTime(null, false);
  // Make the audio context now so the voice clips decode while he looks around. Browsers keep it
  // paused until the first touch, which resumes it (iPad needs a real tap before any sound).
  audio.init();
  for (const ev of ['pointerdown', 'touchend', 'keydown']) document.addEventListener(ev, () => audio.init(), { capture: true });
  fetchClips();
  requestAnimationFrame((t) => { last = t; frame(t); });
  $('start').classList.add('gone');
  resize();
  setPhase('load');
  if (params.has('demo')) demo();
}
boot();

if ('serviceWorker' in navigator && location.protocol !== 'file:' && !params.has('nosw')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// ?demo=N : skip the start screen, load things and run an N-second wash (for testing)
function demo() {
  $('start').classList.add('gone');
  resize();
  setPhase('load');
  const picks = ['dog', 'apple', 'teddy bear', 'duck', 'pizza'];
  const k = +params.get('items') || 3;
  picks.slice(0, k).forEach((name, i) => setTimeout(() => onPick(CATALOG.find((d) => d.name === name), null), 200 + i * 400));
  const T = TIMES.includes(+params.get('demo')) ? +params.get('demo') : 10;
  if (!params.has('stay')) {
    setTimeout(() => { setPhase('timer'); setTime(T, false); }, 400 * k + 1200);
    if (!params.has('hold')) setTimeout(() => setPhase('wash'), 400 * k + 2000);
  }
  window.__state = () => ({ phase, washTime, clips: Object.values(clipBufs).filter(Boolean).length, missing: clipKeys().filter((k) => !clipBytes[k]), items: items.map((it) => [it.def.name, it.state, it.group.position.toArray().map((v) => +v.toFixed(2))]) });
}
