// Genera una maqueta de audio (WAV estereo) + MIDI General MIDI a partir del JSON de la banda.
// Uso: node render_audio.js ruta_json [bpm] [salida_sin_extension] [solo=bongo,pandero,teclado,pc] [sonido=clasico|brasil] [acordes=si|no]
//   solo=...    renderiza solo esos instrumentos (centrados en estereo). Sin solo = mezcla completa.
//   acordes=no  mezcla sin los acordes/bajo de la PC: el teclado solo toca la melodia (agrega _sin_acordes al nombre).
//   sonido=...  timbre del pandero: clasico (por defecto, sonajas tipo pandereta, el mas parecido al pandero real)
//               o brasil (modelo de pandeiro: membrana afinada + 4 pares de platinelas secas; agrega _brasil al nombre).
// Instrumentos sintetizados: teclado (piano simple), bongo (macho/hembra), pandero (parche/sacudida).
// Si existe la carpeta muestras/ con grabaciones reales, se usan en vez del sonido sintetico (ver abajo).
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const pos = args.filter(a => !/^[a-z_]+=/.test(a));
const kv = Object.fromEntries(args.filter(a => /^[a-z_]+=/.test(a)).map(a => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
for (const key of Object.keys(kv)) if (!['solo', 'sonido', 'acordes'].includes(key)) throw new Error('Opcion desconocida: ' + key);
const SONIDO = kv.sonido || 'clasico';
if (!['clasico', 'brasil'].includes(SONIDO)) throw new Error('sonido debe ser clasico o brasil');
const SIN_ACORDES = kv.acordes === 'no';
if (kv.acordes && !['si', 'no'].includes(kv.acordes)) throw new Error('acordes debe ser si o no');
const SOLO = kv.solo ? kv.solo.split(',').map(x => (x === 'pandereta' ? 'pandero' : x)) : null;
const usa = inst => !SOLO || SOLO.includes(inst);
const file = pos[0];
if (!file) throw new Error('Falta la ruta del JSON');
const d = JSON.parse(fs.readFileSync(file, 'utf8'));
const bpm = +(pos[1] || d.metadata.bpm);
const k = d.metadata.bpm / bpm; // escala temporal
const nombre = path.basename(file, '.json').replace(/_\d+(\.\d+)?bpm$/, '') + `_${bpm}bpm` + (SOLO ? '_' + SOLO.join('_') : '') + (SIN_ACORDES ? '_sin_acordes' : '') + (SONIDO === 'brasil' ? '_brasil' : '');
// Salida: <carpeta del JSON>/audio/<nombre>.wav y <carpeta del JSON>/midi/<nombre>.mid (o la ruta dada sin extension)
const outWav = pos[2] ? pos[2] + '.wav' : path.join(path.dirname(file), 'audio', nombre + '.wav');
const outMid = pos[2] ? pos[2] + '.mid' : path.join(path.dirname(file), 'midi', nombre + '.mid');
for (const f of [outWav, outMid]) fs.mkdirSync(path.dirname(f), { recursive: true });
const R = d.robots;
const piano0 = R.unitree_h1_2_piano;
const piano = usa('teclado') ? piano0 : {};
const chordsPC = usa('pc') && !SIN_ACORDES ? (piano0.left_hand_chords || (d.acompanamiento_pc && d.acompanamiento_pc.chords) || []) : [];
const bongo = usa('bongo') ? R.unitree_g1_bongo : [];
const pand = usa('pandero') ? (R.unitree_g1_pandero || R.unitree_g1_pandereta || []) : [];
const pan = p => (SOLO && SOLO.length === 1 ? 0 : p);

const SR = 44100;
const dur = d.metadata.total_duration_s * k + 2.0;
const N = Math.ceil(dur * SR);
const L = new Float32Array(N), Rch = new Float32Array(N);

// ---------- utilidades ----------
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midiOf(n) { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
let seed = 12345; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
function add(t0, sig, len, gain, pan) { // pan -1..1
  const i0 = Math.round(t0 * SR), n = Math.round(len * SR);
  const gl = gain * Math.cos((pan + 1) * Math.PI / 4), gr = gain * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n && i0 + i < N; i++) { const s = sig(i / SR); L[i0 + i] += s * gl; Rch[i0 + i] += s * gr; }
}

// ---------- teclado ----------
function pianoNote(t0, note, durS, gain, pan) {
  const f = hz(midiOf(note)), rel = 0.12, len = durS + rel + 0.6;
  const H = [1, 0.55, 0.3, 0.18, 0.1, 0.06];
  add(t0, t => {
    let s = 0; for (let h = 0; h < H.length; h++) s += H[h] * Math.sin(2 * Math.PI * f * (h + 1) * t * (1 + 0.0004 * h * h)) * Math.exp(-t * (1.5 + h * 1.2));
    const att = Math.min(1, t / 0.004);
    const off = t < durS ? 1 : Math.exp(-(t - durS) / rel * 3);
    return s * att * off;
  }, len, gain, pan);
}
// ---------- bongo: modo fundamental con caida de tono + modo (1,1) + chasquido ----------
function bongoHit(t0, drum, vel, pan, stroke) {
  const macho = drum === 'MACHO';
  const f0 = macho ? 420 : 250, dec = (macho ? 0.09 : 0.16) * (stroke === 'SUAVE' ? 0.45 : 1);
  add(t0, t => {
    const bend = 1 + 0.25 * Math.exp(-t / 0.012);
    const ph = 2 * Math.PI * f0 * (t + 0.25 * 0.012 * (1 - Math.exp(-t / 0.012)));
    const fund = Math.sin(ph) * Math.exp(-t / dec);
    const m2 = 0.35 * Math.sin(2 * Math.PI * f0 * 1.59 * bend * t) * Math.exp(-t / (dec * 0.45));
    const click = 0.5 * rnd() * Math.exp(-t / 0.004);
    return (fund + m2 + click) * Math.min(1, t / 0.0008);
  }, 0.6, 0.55 * vel, pan);
}
// ---------- muestras reales opcionales (carpeta muestras/ junto al proyecto) ----------
// Si existe p.ej. muestras/pandero_golpe.wav se usa en vez del sonido sintetizado.
// Nombres: pandero_golpe.wav, pandero_sacudida.wav, bongo_macho.wav, bongo_hembra.wav (WAV PCM 16/24 bit o float, mono o estereo).
const MUESTRAS_DIR = path.join(__dirname, '..', 'muestras');
function loadWav(f) {
  const b = fs.readFileSync(f);
  let p = 12, fmt = null, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), len = b.readUInt32LE(p + 4);
    if (id === 'fmt ') fmt = { tag: b.readUInt16LE(p + 8), ch: b.readUInt16LE(p + 10), sr: b.readUInt32LE(p + 12), bits: b.readUInt16LE(p + 22) };
    if (id === 'data') data = b.subarray(p + 8, p + 8 + len);
    p += 8 + len + (len & 1);
  }
  if (!fmt || !data) throw new Error('WAV invalido: ' + f);
  const bps = fmt.bits / 8, n = Math.floor(data.length / (bps * fmt.ch)), mono = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < fmt.ch; c++) {
      const o = (i * fmt.ch + c) * bps;
      s += fmt.tag === 3 ? data.readFloatLE(o) : bps === 2 ? data.readInt16LE(o) / 32768 : bps === 3 ? data.readIntLE(o, 3) / 8388608 : data.readInt32LE(o) / 2147483648;
    }
    mono[i] = s / fmt.ch;
  }
  const ratio = fmt.sr / SR, m = Math.floor(n / ratio), y = new Float32Array(m); // remuestreo lineal a 44.1 kHz
  let peak = 1e-9;
  for (let i = 0; i < m; i++) { const x = i * ratio, j = Math.floor(x), f2 = x - j; y[i] = mono[j] * (1 - f2) + (mono[j + 1] ?? 0) * f2; peak = Math.max(peak, Math.abs(y[i])); }
  for (let i = 0; i < m; i++) y[i] /= peak;
  return y;
}
const MUESTRAS = {};
for (const nombre of ['pandero_golpe', 'pandero_sacudida', 'bongo_macho', 'bongo_hembra']) {
  const f = path.join(MUESTRAS_DIR, nombre + '.wav');
  if (fs.existsSync(f)) { MUESTRAS[nombre] = loadWav(f); console.log('  usando muestra real:', path.relative(process.cwd(), f)); }
}
function playSample(buf, t0, gain, pan) { add(t0, t => buf[Math.round(t * SR)] ?? 0, buf.length / SR, gain, pan); }

// ---------- timbre "brasil" (pandeiro ~10"): membrana afinada + 4 pares de platinelas secas ----------
// Membrana circular ideal: modos (m,n) con razones de frecuencia de Bessel; los altos decaen mas rapido.
const MEMB = [[1, 1], [1.594, .55], [2.136, .4], [2.296, .3], [2.653, .22], [2.918, .16], [3.156, .12], [3.501, .08]];
function membrana(t0, f0, gain, pan, dec) {
  const ph = MEMB.map(() => 0); // fase 0: ataque nitido
  add(t0, t => {
    const glide = 1 + 0.03 * Math.exp(-t / 0.015);          // la tension sube con el golpe y baja enseguida
    let s = 0;
    for (let i = 0; i < MEMB.length; i++) {
      const [r, a] = MEMB[i];
      s += a * Math.sin(2 * Math.PI * f0 * r * glide * t + ph[i]) * Math.exp(-t / (dec / Math.pow(r, 1.3)));
    }
    const contacto = 0.35 * rnd() * Math.exp(-t / 0.0025);  // palma contra el cuero
    return (s * 0.45 + contacto) * Math.min(1, t / 0.0006);
  }, 0.9, gain, pan);
}
// Platinelas: cada par cocado produce un "chick" metalico corto (modos inarmonicos + ruido), decaimiento ~40 ms.
const PLAT = [2950, 4380, 5710, 7230, 8920, 11400];
function choquePlatinela(t0, gain, pan, par) {
  const det = 1 + 0.035 * (par - 1.5) + 0.01 * rnd(), dec = 0.03 + 0.012 * Math.abs(rnd());
  const amps = PLAT.map(() => 0.5 + 0.5 * Math.abs(rnd()));
  add(t0, t => {
    let s = 0; for (let i = 0; i < PLAT.length; i++) s += amps[i] * Math.sin(2 * Math.PI * PLAT[i] * det * t) * Math.exp(-t / (dec * (1 - i * 0.08)));
    return (s / PLAT.length + 0.5 * rnd() * Math.exp(-t / 0.002)) * Math.min(1, t / 0.0003);
  }, 0.15, gain, pan);
}
const PARES_PLATINELAS = 4; // el pandero de la banda tiene 4 pares
function platinelas(t0, gain, pan, ventana, rebotes) { // cada par choca 'rebotes' veces dentro de 'ventana' s
  for (let par = 0; par < PARES_PLATINELAS; par++) for (let r = 0; r < rebotes; r++) {
    const dt = r === 0 ? Math.abs(rnd()) * ventana * 0.3 : Math.abs(rnd()) * ventana;
    choquePlatinela(t0 + dt, gain * (r === 0 ? 1 : 0.45) * 5 / PARES_PLATINELAS * 0.9, pan, par);
  }
}

// ---------- timbre "clasico" (sonajas tipo pandereta): el que mas se parece al pandero real de la banda ----------
const JF = [5210, 6830, 8120, 9740, 11300];
function sonajas(t0, gain, pan, spread) { // spread: duracion de la nube de sonajas
  for (let j = 0; j < (spread > 0.05 ? 7 : 3); j++) {
    const dt = j === 0 ? 0 : Math.abs(rnd()) * spread;
    add(t0 + dt, t => {
      let s = 0; for (const f of JF) s += Math.sin(2 * Math.PI * f * (1 + 0.01 * j) * t);
      return (s / JF.length * 0.6 + 0.4 * rnd()) * Math.exp(-t / 0.07) * Math.min(1, t / 0.001);
    }, 0.4, gain * (j === 0 ? 1 : 0.5), pan);
  }
}
function panderoClasico(t0, action, pan) {
  if (action === 'GOLPE_PARCHE') {
    add(t0, t => (Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.05) + 0.4 * rnd() * Math.exp(-t / 0.006)), 0.3, 0.25, pan);
    sonajas(t0, 0.18, pan, 0.03);
  } else sonajas(t0 - 0.03, 0.12, pan, 0.11); // sacudida: nube mas larga y suave
}

function pandero(t0, action, pan) {
  const muestra = MUESTRAS[action === 'GOLPE_PARCHE' ? 'pandero_golpe' : 'pandero_sacudida'];
  if (muestra) return playSample(muestra, action === 'GOLPE_PARCHE' ? t0 : t0 - 0.02, action === 'GOLPE_PARCHE' ? 0.6 : 0.5, pan);
  if (SONIDO === 'clasico') return panderoClasico(t0, action, pan);
  if (action === 'GOLPE_PARCHE') {             // tono grave abierto ("tum") + platinelas que saltan con el golpe
    membrana(t0, 168, 0.55, pan, 0.20);
    platinelas(t0 + 0.002, 0.05, pan, 0.025, 2);
  } else {                                     // sacudida: el aro se mueve y las platinelas chocan; sin parche
    platinelas(t0 - 0.06, 0.018, pan, 0.03, 1); // arranque del movimiento (suave)
    platinelas(t0, 0.05, pan, 0.03, 2);         // inversion del giro: choque principal
  }
}

// ---------- render ----------
for (const n of piano.right_hand_melody || []) pianoNote(n.time_s * k, n.note, n.duration_s * k, 0.32, pan(0.1));
for (const n of piano.left_hand_melody || []) pianoNote(n.time_s * k, n.note, n.duration_s * k, 0.32, pan(-0.1));
for (const c of chordsPC) for (const n of c.notes) pianoNote(c.time_s * k, n, c.duration_s * k * 0.95, 0.12, 0);
for (const e of bongo) {
  const m = MUESTRAS[e.action === 'MACHO' ? 'bongo_macho' : 'bongo_hembra'];
  if (m) playSample(m, e.time_s * k, 0.6 * (e.velocity ?? 0.85), pan(-0.45));
  else bongoHit(e.time_s * k, e.action, e.velocity ?? 0.85, pan(-0.45), e.stroke);
}
for (const e of pand) pandero(e.time_s * k, e.action, pan(0.5));

// reverb simple (Schroeder: 4 comb + 2 allpass) para dar ambiente
function reverb(x) {
  const y = new Float32Array(x.length), combs = [1557, 1617, 1491, 1422], g = 0.78;
  for (const D of combs) { const b = new Float32Array(D); let p = 0; for (let i = 0; i < x.length; i++) { const o = b[p]; b[p] = x[i] + o * g; p = (p + 1) % D; y[i] += o / 4; } }
  for (const D of [225, 556]) { const b = new Float32Array(D); let p = 0; for (let i = 0; i < y.length; i++) { const o = b[p], v = y[i] + o * 0.5; b[p] = v; y[i] = o - v * 0.5; p = (p + 1) % D; } }
  return y;
}
const wL = reverb(L), wR = reverb(Rch);
let peak = 0; for (let i = 0; i < N; i++) { L[i] += 0.18 * wL[i]; Rch[i] += 0.18 * wR[i]; peak = Math.max(peak, Math.abs(L[i]), Math.abs(Rch[i])); }
const norm = 0.89 / peak;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] * norm * 32767), 44 + i * 4); buf.writeInt16LE(Math.round(Rch[i] * norm * 32767), 46 + i * 4); }
fs.writeFileSync(outWav, buf);

// ---------- MIDI General MIDI (formato 0) ----------
const TPQ = 480, spb = 60 / bpm, tick = s => Math.round(s * k / spb * TPQ);
const evs = []; // [tick, bytes]
const note = (t, len, ch, n, v) => { evs.push([tick(t), [0x90 | ch, n, v]]); evs.push([tick(t + len) - 1, [0x80 | ch, n, 0]]); };
for (const n of [...(piano.right_hand_melody || []), ...(piano.left_hand_melody || [])]) note(n.time_s, n.duration_s, 0, midiOf(n.note), 96);
for (const c of chordsPC) for (const n of c.notes) note(c.time_s, c.duration_s, 1, midiOf(n), 64);
for (const e of bongo) note(e.time_s, 0.1, 9, e.action === 'MACHO' ? 60 : 61, Math.round(127 * (e.velocity ?? 0.85)));
// General MIDI no tiene pandeiro: parche ~ conga aguda abierta (63) + platinelas ~ pandereta suave (54)
for (const e of pand) { if (e.action === 'GOLPE_PARCHE') note(e.time_s, 0.1, 9, 63, 100); note(e.time_s, 0.1, 9, 54, e.action === 'GOLPE_PARCHE' ? 60 : 50); }
evs.sort((a, b) => a[0] - b[0] || (a[1][0] & 0xf0) - (b[1][0] & 0xf0));
const vlq = n => { const b = [n & 0x7f]; while ((n >>= 7)) b.unshift((n & 0x7f) | 0x80); return b; };
const us = Math.round(60e6 / bpm);
const [tsN, tsD] = (d.metadata.time_signature || '4/4').split('/').map(Number);
let trk = [0, 0xff, 0x51, 3, us >> 16 & 255, us >> 8 & 255, us & 255, 0, 0xff, 0x58, 4, tsN, Math.log2(tsD), 24, 8, 0, 0xc0, 0, 0, 0xc1, 0];
let last = 0; for (const [t, b] of evs) { trk.push(...vlq(Math.max(0, t - last)), ...b); last = Math.max(last, t); }
trk.push(0, 0xff, 0x2f, 0);
const hdr = Buffer.from([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, TPQ >> 8, TPQ & 255, 0x4d, 0x54, 0x72, 0x6b,
  trk.length >>> 24, trk.length >> 16 & 255, trk.length >> 8 & 255, trk.length & 255]);
fs.writeFileSync(outMid, Buffer.concat([hdr, Buffer.from(trk)]));
console.log(`OK -> ${outWav} (${dur.toFixed(1)} s) y ${outMid} @ ${bpm} BPM`);
