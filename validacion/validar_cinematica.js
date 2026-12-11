// Validacion cinematica/dinamica del arreglo: dedos Inspire (teclado) y joints de brazo G1 (bongo, pandero).
// Uso: node validar_cinematica.js ruta.json [param=valor ...]
// Cada evento se convierte en un perfil de movimiento simple y se compara contra los limites:
//   - Joints: velocidad y torque de los URDF oficiales (unitree_ros), con margen de seguridad.
//   - Dedos Inspire: ciclo bajar-sostener-subir contra el tiempo entre notas del mismo dedo.
// Los parametros marcados (EST) son estimaciones: reemplazarlos por mediciones de banco.
const fs = require('fs');

const P = {
  // ---- Mano Inspire RH56DFTP (teclado) ----
  finger_speed_u_s: 1700,  // unidades/s a velocidad maxima (paper RH56DFX: 500 u en 0.18-0.30 s -> 1700-2800) (EST conservador)
  mm_per_unit: 0.12,       // mm de recorrido de la punta por unidad (EST: ~120 mm en 0-1000)
  hover_mm: 6,             // altura de reposo sobre la tecla
  key_dip_mm: 10,          // profundidad de la tecla
  dwell_s: 0.04,           // tiempo minimo con la tecla abajo
  latency_s: 0.066,        // latencia de comando (se compensa adelantando la orden, no limita el ritmo)
  // ---- Brazo G1 (URDF g1_29dof_rev_1_0) ----
  elbow_vmax: 37, elbow_tmax: 25,          // rad/s, Nm
  shoulder_vmax: 37, shoulder_tmax: 25,
  wrist_roll_vmax: 37, wrist_roll_tmax: 25,
  r_palm: 0.30,            // m, codo -> centro de la palma (URDF 0.2255 m hasta la brida + ~0.08 m de mano)
  I_elbow: 0.086,          // kg m2, antebrazo + mano Inspire (~0.79 kg) respecto al codo (calculado del URDF)
  tau_grav: 3.7,           // Nm, gravedad del antebrazo + mano en horizontal
  I_shoulder: 0.26,        // kg m2, brazo completo respecto al hombro (EST)
  r_shoulder: 0.45,        // m, hombro -> palma
  // ---- Golpes ----
  v_impact_max: 1.6,       // m/s de la palma para velocity=1.0 (EST: golpe fuerte con palma acolchada)
  contact_s: 0.03,         // tiempo en contacto con el parche
  drum_gap_m: 0.18,        // distancia macho <-> hembra
  // ---- Pandero ----
  shake_rad: 0.5,          // amplitud de la sacudida (muneca roll, ida y vuelta)
  shake_s: 0.2,            // duracion deseada de la sacudida
  I_wrist_tamb: 0.012,     // kg m2, mano + pandero (~0.4 kg, 25 cm, agarrado por el aro) respecto al eje del antebrazo (EST)
  // ---- Criterio ----
  margen: 0.6,             // usar como maximo el 60% del limite de velocidad/torque
};
for (const a of process.argv.slice(3)) { const [k, v] = a.split('='); if (!(k in P)) throw new Error('Parametro desconocido ' + k); P[k] = +v; }

const d = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const R = d.robots;
const rows = [];
const estado = u => (u <= P.margen ? 'OK' : u <= 0.85 ? 'AJUSTADO' : 'NO');
function row(robot, elem, valor, limite, unidad, t) {
  const u = valor / limite;
  rows.push({ robot, elem, valor, limite, unidad, t, u });
}

// ---------------- Teclado: dedos ----------------
{
  const piano = R.unitree_h1_2_piano;
  const stroke_u = (P.hover_mm + P.key_dip_mm) / P.mm_per_unit;
  const t_move = stroke_u / P.finger_speed_u_s;
  const cycle = 2 * t_move + P.dwell_s;
  let worst = { gap: Infinity }, notes = 0, black = 0, peakRate = 0;
  for (const [hand, list] of [['D', piano.right_hand_melody], ['I', piano.left_hand_melody || []]]) {
    const last = {};
    list.forEach((n, i) => {
      notes++; if (n.black_key) black++;
      if (last[n.finger] !== undefined) {
        const gap = n.time_s - last[n.finger];
        if (gap < worst.gap) worst = { gap, t: n.time_s, f: `${hand}-${n.finger} (${n.note})` };
      }
      last[n.finger] = n.time_s;
      const w = list.filter(m => m.time_s >= n.time_s && m.time_s < n.time_s + 1).length;
      peakRate = Math.max(peakRate, w);
    });
  }
  const minNoteGap = Math.min(...[piano.right_hand_melody, piano.left_hand_melody || []].flatMap(l => l.slice(1).map((n, i) => n.time_s - l[i].time_s)));
  console.log(`\nTECLADO (H1-2): ${notes} notas, ${black} en teclas negras, pico ${peakRate} notas/s por mano.`);
  console.log(`  Dedo: recorrido ${(P.hover_mm + P.key_dip_mm)} mm = ${stroke_u.toFixed(0)} u -> bajar ${(t_move * 1000).toFixed(0)} ms, ciclo completo ${(cycle * 1000).toFixed(0)} ms (latencia ${P.latency_s * 1000} ms compensada).`);
  console.log(`  Brazos: inmoviles (digitacion fija), 0 rad/s en todos los joints. Notas consecutivas mas juntas: ${(minNoteGap * 1000).toFixed(0)} ms (dedos distintos, sin restriccion).`);
  row('H1-2 teclado', 'Ciclo de dedo (repeticion mismo dedo)', cycle, worst.gap, 's', `${worst.t.toFixed(2)}s ${worst.f}`);
}

// ---------------- Golpes con el codo (bongo y parche de pandero) ----------------
function golpes(robot, list, zoneOf, isStrike, vOf) {
  const lastByHand = {};
  let first = true;
  for (const e of list) {
    if (!isStrike(e)) continue;
    const h = e.hand, z = zoneOf(e), L = lastByHand[h];
    const avail = (L ? e.time_s - L.t : 0.6) - P.contact_s;
    const Td = Math.min(0.2, Math.max(0.06, 0.45 * avail)), Tu = avail - Td;
    const v = vOf(e), w_imp = v / P.r_palm, theta = w_imp * Td / 2;
    const a_dn = w_imp / Td, w_up = 2 * theta / Tu, a_up = 4 * theta / (Tu * Tu);
    const w = Math.max(w_imp, w_up), tau = P.I_elbow * Math.max(a_dn, a_up) + P.tau_grav;
    const tag = `${e.time_s.toFixed(2)}s ${h} ${e.action}${e.stroke ? '/' + e.stroke : ''} (lev. ${(theta * P.r_palm * 100).toFixed(0)} cm)`;
    upd(robot, 'Codo: velocidad', w, P.elbow_vmax, 'rad/s', tag);
    upd(robot, 'Codo: torque', tau, P.elbow_tmax, 'Nm', tag);
    if (L && L.z !== z) { // cambio de tambor durante la subida: hombro
      const dq = P.drum_gap_m / P.r_shoulder, ws = 2 * dq / Tu, as = 4 * dq / (Tu * Tu);
      upd(robot, 'Hombro (cambio macho/hembra): velocidad', ws, P.shoulder_vmax, 'rad/s', tag);
      upd(robot, 'Hombro (cambio macho/hembra): torque', P.I_shoulder * as, P.shoulder_tmax, 'Nm', tag);
    }
    lastByHand[h] = { t: e.time_s, z };
  }
}
const worst = {};
function upd(robot, elem, valor, limite, unidad, t) {
  const k = robot + '|' + elem;
  if (!worst[k] || valor / limite > worst[k].valor / worst[k].limite) worst[k] = { robot, elem, valor, limite, unidad, t };
}
if (R.unitree_g1_bongo) golpes('G1 bongo', R.unitree_g1_bongo, e => e.action, () => true, e => P.v_impact_max * (e.velocity ?? 0.85));
if (R.unitree_g1_cajon) golpes('G1 cajon', R.unitree_g1_cajon, e => e.action, () => true, e => P.v_impact_max * (e.velocity ?? 0.85));
if (R.unitree_g1_pandero) {
  golpes('G1 pandero', R.unitree_g1_pandero, () => 'parche', e => e.action === 'GOLPE_PARCHE', () => 0.75 * P.v_impact_max);
  let lastS = null;
  for (const e of R.unitree_g1_pandero.filter(x => x.action === 'SACUDIDA')) {
    const avail = lastS === null ? 1 : e.time_s - lastS;
    const Ts = Math.min(P.shake_s, avail - 0.02);
    const w = 4 * P.shake_rad / Ts, a = 8 * P.shake_rad / (Ts * Ts);
    upd('G1 pandero', 'Muneca roll (sacudida): velocidad', w, P.wrist_roll_vmax, 'rad/s', `${e.time_s.toFixed(2)}s`);
    upd('G1 pandero', 'Muneca roll (sacudida): torque', P.I_wrist_tamb * a, P.wrist_roll_tmax, 'Nm', `${e.time_s.toFixed(2)}s`);
    lastS = e.time_s;
  }
}
rows.push(...Object.values(worst).map(r => ({ ...r, u: r.valor / r.limite })));

console.log(`\n${d.metadata.song} | ${d.metadata.key || ''} | ${d.metadata.bpm} BPM | margen de seguridad ${P.margen * 100}% del limite\n`);
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('Robot', 14) + pad('Elemento (peor caso)', 42) + pad('Requerido', 12) + pad('Limite', 10) + pad('Uso', 7) + pad('Estado', 10) + 'Donde');
for (const r of rows) {
  const req = r.unidad === 's' ? `${(r.valor * 1000).toFixed(0)} ms` : `${r.valor.toFixed(1)} ${r.unidad}`;
  const lim = r.unidad === 's' ? `${(r.limite * 1000).toFixed(0)} ms` : `${r.limite} ${r.unidad}`;
  console.log(pad(r.robot, 14) + pad(r.elem, 42) + pad(req, 12) + pad(lim, 10) + pad((r.u * 100).toFixed(0) + '%', 7) + pad(estado(r.u), 10) + r.t);
}
const peor = rows.reduce((a, b) => (b.u > a.u ? b : a));
console.log(`\nCuello de botella: ${peor.robot} - ${peor.elem} (${(peor.u * 100).toFixed(0)}% -> ${estado(peor.u)})`);
