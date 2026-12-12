// Genera el arreglo COMPLETO de "Los peces en el rio" para la banda de humanoides.
// Melodia tradicional (referencia: flutetunes.com, Mi menor) + estructura y tempo medidos de la grabacion
// "Mundo Canticuentos" (Sol menor, negra ~119 BPM, ciclo de 84 negras = interludio 20 + estrofa 32 + estribillo 32).
//
// Uso: node generar_arreglo.js [bpm=119] [tono=Am|Gm] [blancas=1|0] [percusion=simple|extendida] [vueltas=3] [salida=ruta.json]
//   blancas=1 (por defecto) -> solo teclas blancas: La menor natural, acorde Em7 en vez de E7. Version definitiva.
//   blancas=0, tono=Am -> La menor armonica: 1 tecla negra (G#4).
//   tono=Gm -> Sol menor: igual que la grabacion, Bb y F# son teclas negras.
//   percusion=simple (OFICIAL, por defecto) -> bongo una negra por golpe con cada mano fija en un tambor; pandero solo sacudidas
//                       con una mano. Se guarda en la carpeta principal.
//   percusion=extendida -> bongo en martillo + pandero con golpes y sacudidas. Se guarda en la subcarpeta extendida/.
//   registro=medio|grave  donde se fija la mano izquierda (no se desplaza en toda la cancion):
//     medio (por defecto) -> B3-C4-D4-E4: toca el Mi4 de la misma octava de la melodia; bicordios Am = Do4+Mi4, Em = Si3+Mi4.
//     grave               -> E3-F3-G3-A3: toca Mi3 (una octava abajo); bicordios Am = Mi3+La3, Em = Mi3+Sol3 (mas oscuro).
//   izquierda=...  que hace la mano izquierda del H1-2:
//     bajo    -> solo reemplaza las notas que la derecha no alcanza (Sol4 y Mi4 de la melodia) por Mi3.
//     acordes -> lo anterior + un bicordio en cada compas (Am = Mi3+La3, Em = Mi3+Sol3).
//     mixto   -> lo anterior pero el bicordio solo cuando cambia el acorde (por defecto).
//     melodia -> comportamiento antiguo (Sol4/Mi4 en la izquierda); no recomendado.
//   La version oficial se guarda en oficial/, la extendida en extendida/.
const fs = require('fs');
const path = require('path');

const opt = { bpm: 119, tono: 'Am', vueltas: 3, blancas: 1, percusion: 'simple', piano: '', izquierda: 'mixto', registro: 'medio', salida: '' }; // version oficial: blancas=1 + percusion simple + piano simple
for (const a of process.argv.slice(2)) { const [k, v] = a.split('='); if (!(k in opt)) throw new Error('Opcion desconocida: ' + k); opt[k] = isNaN(+v) ? v : +v; }
if (opt.percusion === 'completa') opt.percusion = 'extendida';
if (!opt.piano) opt.piano = opt.percusion === 'extendida' ? 'original' : 'simple'; // la extendida conserva la melodia original
if (!['simple', 'original'].includes(opt.piano)) throw new Error('piano debe ser simple u original');
if (!['simple', 'extendida'].includes(opt.percusion)) throw new Error('percusion debe ser simple o extendida');
if (!['bajo', 'acordes', 'mixto', 'melodia'].includes(opt.izquierda)) throw new Error('izquierda debe ser bajo, acordes, mixto o melodia');
const BPM = opt.bpm, SPB = 60 / BPM, VUELTAS = opt.vueltas;
if (opt.tono !== 'Am') opt.blancas = 0; // blancas solo aplica a La menor
if (!opt.blancas) opt.izquierda = 'melodia'; // la mano izquierda nueva esta pensada para la version de teclas blancas
if (!['medio', 'grave'].includes(opt.registro)) throw new Error('registro debe ser medio o grave');
// Posicion fija de la mano izquierda (menique -> indice, de grave a agudo), nota que reemplaza Sol4/Mi4 y bicordios
const IZQ = opt.registro === 'grave'
  ? { teclas: ['E3', 'F3', 'G3', 'A3'], sust: 'E3', bicordio: { Am: ['E3', 'A3'], E7: ['E3', 'G3'] }, txt: 'Am = Mi3+La3, Em = Mi3+Sol3' }
  : { teclas: ['B3', 'C4', 'D4', 'E4'], sust: 'E4', bicordio: { Am: ['C4', 'E4'], E7: ['B3', 'E4'] }, txt: 'Am = Do4+Mi4, Em = Si3+Mi4' };
const DIR = path.join(__dirname, '..', opt.percusion === 'extendida' ? 'extendida' : 'oficial');
const OUT = opt.salida || path.join(DIR, `${opt.tono}${opt.blancas ? '_blancas' : ''}_${opt.percusion}_${BPM}bpm.json`);
fs.mkdirSync(path.dirname(OUT), { recursive: true });

// ---------- melodia en La menor (beats en negras, relativos a la seccion) ----------
const FRASE_A = [ // "La Virgen se esta peinando / entre cortina y cortina"
  [0, 'C5', 1], [1, 'C5', .5], [1.5, 'C5', .5], [2, 'C5', 1], [3, 'B4', .5], [3.5, 'A4', .5],
  [4, 'B4', .5], [4.5, 'A4', .5], [5, 'B4', .5], [5.5, 'G#4', .5], [6, 'E4', 2],
  [8, 'D5', 1], [9, 'D5', .5], [9.5, 'D5', .5], [10, 'D5', 1], [11, 'C5', .5], [11.5, 'B4', .5],
  [12, 'C5', .5], [12.5, 'B4', .5], [13, 'C5', .5], [13.5, 'B4', .5], [14, 'A4', 1],
];
const ESTROFA = [...FRASE_A, ...FRASE_A.map(([b, n, d]) => [b + 16, n, d])];
const MIRA = [ // "Pero mira como beben los peces en el rio / pero mira como beben por ver a Dios nacido"
  [0, 'C5', .5], [.5, 'C5', .5], [1, 'C5', .5], [1.5, 'C5', .5], [2, 'C5', 1], [3, 'C5', .5], [3.5, 'C5', .5],
  [4, 'D5', .5], [4.5, 'C5', .5], [5, 'D5', .5], [5.5, 'C5', .5], [6, 'B4', .5], [6.5, 'B4', .5],
  [7.5, 'B4', .25], [7.75, 'C5', .25],
  [8, 'D5', .5], [8.5, 'C5', .5], [9, 'D5', .5], [9.5, 'C5', .5], [10, 'B4', 1], [11, 'B4', .5], [11.5, 'A4', .5],
  [12, 'G#4', .5], [12.5, 'A4', .5], [13, 'B4', .5], [13.5, 'C5', .5], [14, 'A4', .5], [14.5, 'A4', .5],
];
const BEBEN = [ // "Beben y beben y vuelven a beber / los peces en el rio por ver a Dios nacer"
  [0, 'C5', 1], [1, 'C5', .5], [1.5, 'C5', .5], [2, 'C5', 1], [3, 'C5', .5], [3.5, 'C5', .5],
  [4, 'D5', .5], [4.5, 'C5', .5], [5, 'D5', .5], [5.5, 'C5', .5], [6, 'B4', 1],
  [7.5, 'B4', .25], [7.75, 'C5', .25],
  [8, 'D5', .5], [8.5, 'C5', .5], [9, 'D5', .5], [9.5, 'C5', .5], [10, 'B4', 1], [11, 'B4', .5], [11.5, 'A4', .5],
  [12, 'G#4', .5], [12.5, 'A4', .5], [13, 'B4', .5], [13.5, 'C5', .5], [14, 'A4', 1],
];
const ESTRIBILLO = [[-0.5, 'A4', .25], [-0.25, 'B4', .25], ...MIRA, ...BEBEN.map(([b, n, d]) => [b + 16, n, d])];
// Interludio (20 negras, como en la grabacion): 4 negras solo percusion + "Beben y beben" en el teclado
const INTERLUDIO = BEBEN.map(([b, n, d]) => [b + 4, n, d]);
const INTER_BEATS = 20, ESTROFA_BEATS = 32, ESTRIB_BEATS = 32, CICLO = INTER_BEATS + ESTROFA_BEATS + ESTRIB_BEATS;

const ARM_ESTROFA = ['Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am', 'Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am'];
const ARM_ESTRIBILLO = ['Am', 'Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am', 'Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am'];
const ARM_INTER = ['Am', 'Am', 'Am', 'Am', 'E7', 'E7', 'E7', 'E7', 'Am', 'Am'];
const ACORDE = { Am: { bajo: 'A2', notas: ['A3', 'C4', 'E4'] }, E7: { bajo: 'E2', notas: ['E3', 'G#3', 'B3', 'D4'] } };
if (opt.blancas) ACORDE.E7 = { bajo: 'E2', notas: ['E3', 'G3', 'B3', 'D4'] }; // Em7: sin G#

// ---------- tonalidad y digitacion fija ----------
const NOMBRES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = n => { const m = /^([A-G])(#|b)?(\d)$/.exec(n); return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const nameOf = m => NOMBRES[m % 12] + (Math.floor(m / 12) - 1);
const TONOS = {
  Am: { tr: 0, nombre: 'La menor',
    dedos: { A4: ['RIGHT', 'INDEX'], B4: ['RIGHT', 'MIDDLE'], C5: ['RIGHT', 'RING'], D5: ['RIGHT', 'PINKY'], 'G#4': ['LEFT', 'INDEX'], G4: ['LEFT', 'INDEX'], E4: ['LEFT', 'MIDDLE'],
 } },
  Gm: { tr: -2, nombre: 'Sol menor (como la grabacion)',
    dedos: { G4: ['RIGHT', 'INDEX'], A4: ['RIGHT', 'MIDDLE'], 'A#4': ['RIGHT', 'RING'], C5: ['RIGHT', 'PINKY'], 'F#4': ['LEFT', 'INDEX'], D4: ['LEFT', 'MIDDLE'] } },
};
const TONO = TONOS[opt.tono]; if (!TONO) throw new Error('tono debe ser Am o Gm');
if (opt.izquierda !== 'melodia') { // la izquierda deja de tocar Sol4/Mi4 de la melodia y queda fija en su posicion
  delete TONO.dedos['G#4']; delete TONO.dedos.G4; delete TONO.dedos.E4;
  IZQ.teclas.forEach((n, i) => { TONO.dedos[n] = ['LEFT', ['PINKY', 'RING', 'MIDDLE', 'INDEX'][i]]; });
}
const tr = n => nameOf(midiOf(opt.blancas && n === 'G#4' ? 'G4' : n) + TONO.tr);
const NEGRA = n => [1, 3, 6, 8, 10].includes(midiOf(n) % 12);

const LETRA = [
  'La Virgen se esta peinando entre cortina y cortina; los cabellos son de oro y el peine de plata fina.',
  'La Virgen esta lavando y tendiendo en el romero; los pajarillos cantando y el romero floreciendo.',
  'La Virgen lava panales y los tiende en el romero; los pajarillos cantando y el agua se va riendo.',
];
const T = b => +(b * SPB).toFixed(4), r3 = x => +x.toFixed(3);
const right = [], left = [], chords = [], bongo = [], pand = [], secciones = [];

// Piano SIMPLE: (1) cada par de semicorcheas -> una corchea con la segunda nota (quita las anacrusas rapidas);
// (2) notas repetidas a menos de 1 negra de la ultima nota tocada se funden en una nota mas larga.
// Resultado: un mismo dedo nunca repite antes de 1 negra; dedos distintos como minimo cada corchea.
function simplificarMelodia(lista) {
  const a = [];
  for (let i = 0; i < lista.length; i++) {
    const [b, n, d] = lista[i], sig = lista[i + 1];
    if (d < 0.5 && sig && sig[2] < 0.5 && Math.abs(sig[0] - (b + d)) < 1e-9) { a.push([b, sig[1], d + sig[2]]); i++; }
    else a.push([b, n, d]);
  }
  const res = [];
  for (const [b, n, d] of a) {
    const u = res[res.length - 1];
    if (u && u[1] === n && b - u[0] < 1 - 1e-9) u[2] = b + d - u[0];
    else res.push([b, n, d]);
  }
  return res;
}
function melodia(lista0, base, vel) {
  const lista = opt.piano === 'simple' ? simplificarMelodia(lista0) : lista0;
  for (const [b, n0, d] of lista) {
    let n = tr(n0);
    if (opt.izquierda !== 'melodia' && (n === 'G4' || n === 'E4')) n = IZQ.sust; // la derecha no alcanza: Mi en la izquierda
    const [hand, finger] = TONO.dedos[n];
    (hand === 'RIGHT' ? right : left).push({ time_s: T(base + b), note: n, duration_s: r3(d * SPB), finger,
      black_key: NEGRA(n), velocity: vel, role: 'melodia' });
  }
}
// Bicordios de la mano izquierda, siempre dentro de su posicion fija (ver IZQ)
const BICORDIO = IZQ.bicordio;
let acordePrevio = null;
function armonia(lista, base) {
  lista.forEach((c, i) => {
    const b = base + 2 * i, a = ACORDE[c], ct = c === 'Am' ? (TONO.tr ? 'Gm' : 'Am') : (TONO.tr ? 'D7' : opt.blancas ? 'Em7' : 'E7');
    if (opt.izquierda === 'acordes' || (opt.izquierda === 'mixto' && c !== acordePrevio)) {
      for (const n of BICORDIO[c]) left.push({ time_s: T(b), note: n, duration_s: r3(2 * SPB * 0.9), finger: TONO.dedos[n][1],
        black_key: false, velocity: 0.55, role: 'acompanamiento', chord: ct });
    }
    acordePrevio = c;
    chords.push({ time_s: T(b), chord: ct, notes: [tr(a.bajo)], duration_s: r3(2 * SPB) });
    chords.push({ time_s: T(b + .5), chord: ct, notes: a.notas.map(tr), duration_s: r3(SPB) });
    chords.push({ time_s: T(b + 1.5), chord: ct, notes: a.notas.map(tr), duration_s: r3(.5 * SPB) });
  });
}
function martillo(b0, b1, escala) { // 8 corcheas / 4 negras; 1-6 MACHO (1 acentuado), 7-8 HEMBRA abiertos
  for (let b = b0, i = 0; b < b1 - 1e-9; b += .5, i = (i + 1) % 8) {
    const h = i >= 6;
    bongo.push({ time_s: T(b), action: h ? 'HEMBRA' : 'MACHO', hand: i % 2 ? 'LEFT' : 'RIGHT',
      stroke: (h || i === 0) ? 'ABIERTO' : 'SUAVE', velocity: r3((h ? .95 : i === 0 ? .9 : .6) * escala) });
  }
}
function pandero(b0, b1, denso) { // normal: golpe en 1, sacudida en 2 | denso: golpe en negras, sacudida en contratiempos
  for (let b = b0; b < b1 - 1e-9; b += denso ? .5 : 1) {
    const golpe = denso ? (Math.abs(b % 1) < 1e-9) : (Math.abs((b - b0) % 2) < 1e-9);
    pand.push({ time_s: T(b), action: golpe ? 'GOLPE_PARCHE' : 'SACUDIDA', hand: golpe ? 'RIGHT' : 'LEFT' });
  }
}
// ---- Percusion SIMPLE (version OFICIAL) ----
// Bongo: cada mano fija en un tambor (derecha=HEMBRA, izquierda=MACHO), una negra por golpe, todo ABIERTO.
function bongoSimple(b0, b1, escala) {
  for (let b = b0; b < b1 - 1e-9; b += 1) {
    const uno = Math.abs((b - b0) % 2) < 1e-9;
    bongo.push({ time_s: T(b), action: uno ? 'HEMBRA' : 'MACHO', hand: uno ? 'RIGHT' : 'LEFT', stroke: 'ABIERTO',
      velocity: r3((uno ? .95 : .8) * escala) });
  }
}
// Pandero: una sola mano (izquierda) sostiene y sacude; sin golpes al parche. Estrofa: 1 por compas; estribillo: 1 por negra.
function panderoSimple(b0, b1, denso) {
  for (let b = b0; b < b1 - 1e-9; b += denso ? 1 : 2) pand.push({ time_s: T(b), action: 'SACUDIDA', hand: 'LEFT' });
}
const SIMPLE = opt.percusion === 'simple';
const perc = (b0, b1, fuerte) => SIMPLE
  ? (bongoSimple(b0, b1, fuerte ? 1 : 0.8), panderoSimple(b0, b1, fuerte))
  : (martillo(b0, b1, fuerte ? 1 : 0.8), pandero(b0, b1, fuerte));

for (let v = 0; v < VUELTAS; v++) {
  const i0 = v * CICLO, e = i0 + INTER_BEATS, s = e + ESTROFA_BEATS;
  secciones.push({ nombre: v === 0 ? 'Intro (4 negras de percusion = conteo, luego teclado)' : `Interludio ${v}`, inicio_s: T(i0) });
  secciones.push({ nombre: `Estrofa ${v + 1}`, inicio_s: T(e), letra: LETRA[v % LETRA.length] });
  secciones.push({ nombre: `Estribillo ${v + 1}`, inicio_s: T(s - .5), letra: 'Pero mira como beben los peces en el rio... Beben y beben y vuelven a beber...' });
  melodia(INTERLUDIO, i0, 0.8); armonia(ARM_INTER, i0);
  perc(i0, e, false);
  melodia(ESTROFA, e, 0.7); armonia(ARM_ESTROFA, e);
  perc(e, s, false);
  melodia(ESTRIBILLO, s, 0.9); armonia(ARM_ESTRIBILLO, s);
  const fin = v === VUELTAS - 1 ? s + 30 : s + ESTRIB_BEATS;
  perc(s, fin, true);
}
const FIN = (VUELTAS - 1) * CICLO + INTER_BEATS + ESTROFA_BEATS + 30;
right.sort((a, b) => a.time_s - b.time_s);
right[right.length - 1].duration_s = r3(2 * SPB);
bongo.push({ time_s: T(FIN), action: 'HEMBRA', hand: 'RIGHT', stroke: 'ABIERTO', velocity: 1.0 });
if (SIMPLE) pand.push({ time_s: T(FIN), action: 'SACUDIDA', hand: 'LEFT' });
else {
  pand.push({ time_s: T(FIN), action: 'GOLPE_PARCHE', hand: 'RIGHT' });
  pand.push({ time_s: T(FIN + .5), action: 'SACUDIDA', hand: 'LEFT' });
}
secciones.push({ nombre: 'Final', inicio_s: T(FIN) });

// ---------- Movimiento explicito por evento (mismo modelo que validar_cinematica.js) ----------
const MOV = { t_dedo_s: 0.078, dwell_s: 0.04, reposo_mm: 6, fondo_mm: 10, v_impacto_max: 1.6, contacto_s: 0.03, sacudida_s: 0.2, sacudida_rad: 0.5 };
function anotarDedos(list) {
  for (const n of list) {
    n.press_start_s = r3(n.time_s - MOV.t_dedo_s);                                   // empezar a bajar el dedo
    n.release_start_s = r3(n.time_s + Math.max(MOV.dwell_s, n.duration_s - 2 * MOV.t_dedo_s)); // empezar a subir
  }
}
function anotarGolpes(list, esGolpe, vDe) {
  const last = {};
  for (const e of list) {
    if (!esGolpe(e)) continue;
    const avail = (last[e.hand] !== undefined ? e.time_s - last[e.hand] : 0.6) - MOV.contacto_s;
    const Td = Math.min(0.2, Math.max(0.06, 0.45 * avail)), v = vDe(e);
    e.impact_speed_mps = r3(v);
    e.lift_height_cm = +(v * Td / 2 * 100).toFixed(1);
    e.downswing_start_s = r3(e.time_s - Td);
    last[e.hand] = e.time_s;
  }
}
function anotarSacudidas(list) {
  for (const e of list) if (e.action === 'SACUDIDA') { e.shake_start_s = r3(e.time_s - MOV.sacudida_s / 2); e.shake_amplitude_rad = MOV.sacudida_rad; }
}
// Mano izquierda: si la misma tecla se repite a menos de 1 negra, se funde con la anterior (limite del dedo)
{
  left.sort((a, b) => a.time_s - b.time_s || (a.role === 'melodia' ? -1 : 1));
  const res = [];
  for (const n of left) {
    const u = [...res].reverse().find(m => m.note === n.note);
    if (u && n.time_s - u.time_s < SPB - 1e-6) { u.duration_s = r3(Math.max(u.time_s + u.duration_s, n.time_s + n.duration_s) - u.time_s); if (n.role === 'melodia') u.role = 'melodia'; }
    else res.push(n);
  }
  // Una tecla no puede volver a tocarse mientras sigue apretada: si la siguiente nota en la misma tecla
  // (p. ej. Mi4 de la melodia despues de un bicordio con Mi4) llega antes de soltarla, se acorta la anterior.
  for (let i = 0; i < res.length; i++) {
    const sig = res.slice(i + 1).find(m => m.note === res[i].note);
    if (sig && res[i].time_s + res[i].duration_s > sig.time_s - 0.15) res[i].duration_s = r3((sig.time_s - res[i].time_s) * 0.8);
  }
  left.length = 0; left.push(...res);
}
anotarDedos(right); anotarDedos(left);
anotarGolpes(bongo, () => true, e => MOV.v_impacto_max * e.velocity);
anotarGolpes(pand, e => e.action === 'GOLPE_PARCHE', () => 0.75 * MOV.v_impacto_max);
anotarSacudidas(pand);

// ---------- Especificacion de movimientos (para que otro sistema/politica lo interprete sin ambiguedad) ----------
const ESPEC = {
  convenciones: {
    tiempo: 'Todos los tiempos en segundos desde la orden de inicio comun (t=0 = primer sonido), compartida por los 3 robots y la PC (reloj sincronizado NTP/PTP). Algunos *_start_s del comienzo son negativos: cada robot debe recibir la orden al menos 1 s antes de t=0 para preparar el primer movimiento.',
    time_s: 'Instante en que DEBE SONAR: contacto de la palma con el parche, tecla llegando al fondo, o golpe seco de la sacudida. NO es el instante de la orden: el controlador debe adelantarse segun su latencia.',
    campos_de_movimiento: 'press_start_s, release_start_s, downswing_start_s, lift_height_cm, impact_speed_mps, shake_start_s y shake_amplitude_rad son una referencia calculada con un modelo simple (validacion/validar_cinematica.js). Una politica entrenada puede generar su propia trayectoria mientras cumpla time_s, la mano, el objetivo y la intensidad.',
    mano: 'RIGHT / LEFT desde el punto de vista del robot.',
    velocity: 'Intensidad 0-1. Golpes: velocidad de la palma al impacto = 1.6 m/s * velocity (estimado, calibrar por sonido).',
    instrumentos: 'Las posiciones de los instrumentos respecto a cada robot NO estan en este archivo: deben medirse/calibrarse en el montaje real.',
  },
  unitree_h1_2_piano: {
    instrumento: 'Teclado de 61+ teclas de tamano estandar (tecla blanca 23.5 mm), sobre soporte frente al robot de pie.',
    postura: 'Ambos brazos FIJOS durante toda la cancion (0 rad/s); cada dedo queda sobre su tecla. Solo se mueven los dedos Inspire.',
    mapa_dedos: Object.fromEntries(Object.entries(TONO.dedos).filter(([n]) => [...right, ...left].some(x => x.note === n)).map(([n, [h, f]]) => [n, `${h}-${f}`])),
    accion_nota: `El dedo espera ${MOV.reposo_mm} mm sobre la tecla, baja ${MOV.reposo_mm + MOV.fondo_mm} mm hasta el fondo (~${MOV.t_dedo_s * 1000} ms), sostiene y sube en release_start_s. Pulgar sin uso.`,
    mano_izquierda: {
      bajo: 'Fija sobre ' + IZQ.teclas.join('-') + ' (menique-anular-medio-indice). Solo toca ' + IZQ.sust + ' en lugar de las notas de la melodia que la derecha no alcanza (Sol4 y Mi4).',
      acordes: 'Fija sobre ' + IZQ.teclas.join('-') + '. Toca ' + IZQ.sust + ' en lugar de Sol4/Mi4 de la melodia y un bicordio al inicio de cada compas: ' + IZQ.txt + '.',
      mixto: 'Fija sobre ' + IZQ.teclas.join('-') + '. Toca ' + IZQ.sust + ' en lugar de Sol4/Mi4 de la melodia y un bicordio solo cuando cambia el acorde: ' + IZQ.txt + '.',
      melodia: 'Toca Sol4 y Mi4 de la melodia (version antigua).',
    }[opt.izquierda] + ' Campo role de cada nota: melodia o acompanamiento. La mano no se desplaza en toda la cancion.',
    melodia: opt.piano === 'simple' ? 'SIMPLIFICADA: sin semicorcheas y sin repeticiones rapidas; un mismo dedo toca como maximo 1 vez por negra (' + r3(SPB) + ' s), dedos distintos como maximo 1 nota por corchea.' : 'ORIGINAL: incluye anacrusas en semicorcheas y notas repetidas en corcheas con el mismo dedo.',
    campos: 'time_s (tecla al fondo), note, duration_s (cuanto suena), finger, velocity (0-1, opcional segun teclado), press_start_s, release_start_s.',
  },
  unitree_g1_bongo: {
    instrumento: 'Bongo en soporte a la altura de la cintura frente al robot: MACHO (parche chico, agudo) a la IZQUIERDA del robot, HEMBRA (parche grande, grave) a la DERECHA. Distancia entre centros ~18 cm.',
    acciones: {
      MACHO: 'Golpe con la palma (acolchada) en el parche chico, cerca del borde.',
      HEMBRA: 'Golpe con la palma (acolchada) en el parche grande, cerca del borde.',
    },
    stroke: SIMPLE ? {
      ABIERTO: 'Unico tipo de golpe en esta version: rebota de inmediato, la palma deja el parche en <30 ms para que resuene.',
    } : {
      ABIERTO: 'Golpe que rebota de inmediato: la palma deja el parche en <30 ms para que resuene.',
      SUAVE: 'Golpe ligero y apagado: la palma se queda ~50 ms apoyada sobre el parche.',
    },
    movimiento_sugerido: SIMPLE
      ? 'Cada mano queda fija sobre SU tambor toda la cancion (derecha sobre HEMBRA, izquierda sobre MACHO) y alternan: derecha en el tiempo 1, izquierda en el tiempo 2. Golpe con el codo (flexion), muneca firme; el hombro no se mueve.'
      : 'Golpe principalmente con el codo (flexion), muneca firme. Cambio de tambor con hombro durante la subida.',
    seguridad: 'NO golpear con los dedos Inspire extendidos (los actuadores no toleran impactos): mano cerrada/plana con guante acolchado o baqueta blanda.',
    campos: 'time_s (contacto), action, hand, stroke, velocity, impact_speed_mps, lift_height_cm (altura de la palma sobre el parche al iniciar la bajada), downswing_start_s.',
  },
  unitree_g1_pandero: SIMPLE ? {
    instrumento: 'Pandero brasileno (pandeiro, ~25 cm / 10", ~0.4 kg, 4 pares de platinelas) sostenido SOLO con la mano IZQUIERDA (agarre por el aro, parche vertical). La mano derecha no participa.',
    acciones: { SACUDIDA: 'Giro rapido de muneca (roll) de ida y vuelta con amplitud shake_amplitude_rad; el sonido principal ocurre en la inversion del giro (time_s).' },
    campos: 'time_s, action, hand, shake_start_s, shake_amplitude_rad.',
  } : {
    instrumento: 'Pandero brasileno (pandeiro, ~25 cm / 10", ~0.4 kg, 4 pares de platinelas) sostenido con la mano IZQUIERDA (agarre por el aro, parche mirando hacia la derecha del robot).',
    acciones: {
      GOLPE_PARCHE: 'La mano DERECHA golpea el parche cerca del borde con la palma o la base del pulgar (acolchada) y rebota: tono grave abierto ("tum"). La izquierda lo mantiene firme; las platinelas suenan solas con el golpe.',
      SACUDIDA: 'La mano IZQUIERDA gira la muneca (roll) de ida y vuelta con amplitud shake_amplitude_rad; el sonido principal ocurre en la inversion del giro (time_s).',
    },
    campos: 'time_s, action, hand, impact_speed_mps / lift_height_cm / downswing_start_s (solo GOLPE_PARCHE), shake_start_s / shake_amplitude_rad (solo SACUDIDA).',
  },
  acompanamiento_pc: 'Bajo y acordes que reproduce la PC (no es un robot), con la misma orden de inicio.',
};

const byT = (a, b) => a.time_s - b.time_s;
const d = {
  metadata: {
    song: 'Los Peces en el Rio (' + (SIMPLE ? 'version OFICIAL, percusion simple' : 'version extendida, percusion completa') + ')', bpm: BPM, time_signature: '2/4', key: TONO.nombre + (opt.blancas ? ' natural (solo teclas blancas)' : ''),
    total_duration_s: T(FIN + 2),
    notes: 'Piano ' + (opt.piano === 'simple' ? 'SIMPLIFICADO (sin semicorcheas ni repeticiones rapidas). ' : 'ORIGINAL. ') + 'Mano izquierda: ' + opt.izquierda + '. ' + 'Estructura de la grabacion de referencia: [interludio 20 negras + estrofa 32 + estribillo 32] x ' + VUELTAS + '. ' +
      'H1-2 toca la melodia con digitacion fija (cada dedo una tecla, sin mover los brazos): ' +
      Object.entries(TONO.dedos).map(([n, [h, f]]) => `${n}=${h === 'RIGHT' ? 'D' : 'I'}-${f}`).join(', ') + '. ' +
      'La armonia la reproduce la PC. ' + (SIMPLE
        ? 'Percusion SIMPLE (oficial): bongo una negra por golpe, cada mano fija en un tambor (derecha=HEMBRA, izquierda=MACHO), todo ABIERTO; pandero solo sacudidas con la mano izquierda.'
        : 'Percusion EXTENDIDA: bongo en martillo; pandero con golpes y sacudidas, mas denso en los estribillos.'),
    referencias: ['https://www.flutetunes.com/tunes.php?id=321', 'Los Peces En El Rio, Villancico Animado - Mundo Canticuentos.mp3'],
    secciones,
  },
  especificacion_movimientos: ESPEC,
  robots: {
    unitree_h1_2_piano: { right_hand_melody: right, left_hand_melody: left.sort(byT) },
    unitree_g1_bongo: bongo.sort(byT),
    unitree_g1_pandero: pand.sort(byT),
  },
  acompanamiento_pc: { chords: chords.sort(byT) },
};
fs.writeFileSync(OUT, JSON.stringify(d, null, 2));
const all = [...right, ...left];
console.log(`OK -> ${OUT}`);
console.log(`  ${TONO.nombre}, ${BPM} BPM, ${d.metadata.total_duration_s}s | notas ${all.length} (teclas negras: ${all.filter(n => n.black_key).length}) | bongo ${bongo.length} | pandero ${pand.length}`);
secciones.forEach(s => console.log(`  ${String(s.inicio_s).padStart(8)}s  ${s.nombre}`));
