/* Núcleo de reconocimiento: sin DOM, probado aparte. */
const Core = (() => {
  const clamp = v => Math.max(0, Math.min(1, v));
  const hi = (v, a, b) => clamp((v - a) / (b - a));      // 0 en a → 1 en b
  const lo = (v, a, b) => 1 - hi(v, a, b);              // 1 en a → 0 en b
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const len = a => Math.hypot(a.x, a.y, a.z);
  const ang = (a, b, c) => {
    const u = sub(a, b), v = sub(c, b);
    const k = dot(u, v) / ((len(u) * len(v)) || 1e-6);
    return Math.acos(Math.max(-1, Math.min(1, k))) * 180 / Math.PI;
  };
  const FI = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
  const DN = ['índice', 'medio', 'anular', 'meñique'];

  /* Marco canónico: muñeca en el origen, lado del índice hacia +x
     (así la mano derecha y la izquierda se comparan igual). */
  function canon(l, aspect = 4 / 3) {
    const sg = Math.sign(l[5].x - l[17].x) || 1;
    return l.map(p => ({ x: (p.x - l[0].x) * aspect * sg, y: p.y - l[0].y, z: (p.z - l[0].z) * aspect }));
  }

  function features(l, aspect = 4 / 3) {
    const P = canon(l, aspect);
    const s = len(P[9]) || 1e-6;
    const d = (i, j) => len(sub(P[i], P[j])) / s;
    const F = { ext: [], cur: [], hook: [], curve: [], bend: [], mcp: [] };
    FI.forEach(([m, p, q, t], i) => {
      const bend = (180 - ang(P[m], P[p], P[q])) + (180 - ang(P[p], P[q], P[t]));
      const mcp = 180 - ang(P[0], P[m], P[p]);
      F.bend[i] = bend; F.mcp[i] = mcp;
      F.ext[i] = lo(bend, 40, 80) * lo(mcp, 35, 60);
      F.cur[i] = hi(bend + mcp, 165, 215);
      F.hook[i] = hi(bend, 70, 100) * lo(mcp, 40, 65);
      F.curve[i] = hi(bend + mcp, 55, 85) * lo(bend + mcp, 200, 235);
    });
    // Pulgar: u = posición a lo ancho de la palma (0 meñique → 1 índice), v = altura (1 = nudillos)
    const a = P[17], ab = sub(P[5], P[17]);
    const ab2 = ab.x * ab.x + ab.y * ab.y;
    const t4 = sub(P[4], a);
    F.u = ab2 > (0.3 * s) ** 2 ? (t4.x * ab.x + t4.y * ab.y) / ab2 : 1;
    F.v = (P[4].x * P[9].x + P[4].y * P[9].y) / (s * s);
    F.tipV = [8, 12, 16].reduce((acc, t) => acc + (P[t].x * P[9].x + P[t].y * P[9].y) / (s * s), 0) / 3;
    F.thZ = (P[4].z - (P[6].z + P[10].z) / 2) / s;
    F.dTI = d(4, 8); F.dTM = d(4, 12); F.dIM = d(8, 12); F.dT10 = d(4, 10); F.dT6 = d(4, 6); F.dT5 = d(4, 5);
    F.thOut = hi(F.dT5, 0.55, 0.85) * hi(F.u, 1.0, 1.2);
    F.thSide = hi(F.u, 0.8, 0.95) * lo(F.u, 1.45, 1.7) * lo(F.dT6, 0.6, 0.9) * lo(F.dT5, 0.85, 1.1);
    F.thAcross = lo(F.u, 0.85, 1.05);
    F.cross = hi((P[12].x - P[8].x) / s, -0.02, 0.1);
    // Dirección del índice en la imagen (no canónica): arriba / lado / abajo
    const rx = (l[8].x - l[5].x) * aspect, ry = l[8].y - l[5].y, rn = Math.hypot(rx, ry) || 1e-6;
    F.up = hi(-ry / rn, 0.45, 0.75);
    F.down = hi(ry / rn, 0.3, 0.6);
    F.side = hi(Math.abs(rx / rn), 0.6, 0.85);
    return F;
  }

  const E = i => F => [F.ext[i], `Estira el ${DN[i]}`];
  const C = i => F => [F.cur[i], `Cierra el ${DN[i]}`];
  const K = i => F => [Math.max(F.curve[i], F.cur[i] * 0.8), `Curva el ${DN[i]}`];
  const Q2 = i => F => [F.curve[i], `Curva el ${DN[i]}, sin cerrarlo del todo`];
  const fist = [C(0), C(1), C(2), C(3)];
  const R = (...conds) => F => conds.map(c => c(F));
  const c = (fn, hint) => F => [fn(F), hint];

  const RULES = {
    A: R(...fist, c(F => F.thSide, 'Pulgar estirado al costado del índice')),
    B: R(E(0), E(1), E(2), E(3), c(F => lo(F.dIM, 0.35, 0.55), 'Junta los dedos'),
         c(F => F.thAcross, 'Dobla el pulgar sobre la palma'), c(F => F.up, 'Dedos hacia arriba')),
    C: R(Q2(0), Q2(1), Q2(2), Q2(3), c(F => hi(F.dTI, 0.3, 0.5) * lo(F.dTI, 1.3, 1.6), 'Deja un espacio entre pulgar e índice'),
         c(F => lo(F.ext[0], 0.5, 0.9), 'Curva más los dedos')),
    D: R(E(0), K(1), K(2), K(3), c(F => lo(F.dTM, 0.35, 0.6), 'Toca la punta del pulgar con el medio'),
         c(F => F.up, 'Índice hacia arriba')),
    E: R(...fist, c(F => F.thAcross, 'Recoge el pulgar bajo las puntas'),
         c(F => hi(F.tipV - F.v, -0.05, 0.12), 'Las puntas de los dedos van sobre el pulgar'),
         c(F => lo(F.dTI, 0.6, 0.9), 'Acerca las puntas al pulgar'),
         c(F => hi(F.thZ, -0.06, 0.04), 'El pulgar va recogido detrás de las puntas')),
    F: R(c(F => lo(F.dTI, 0.3, 0.5), 'Junta pulgar e índice'), E(1), E(2), E(3)),
    G: R(E(0), C(1), C(2), C(3), c(F => F.side, 'Apunta el índice hacia el lado')),
    H: R(E(0), E(1), C(2), C(3), c(F => F.side, 'Apunta los dedos hacia el lado'),
         c(F => lo(F.dIM, 0.35, 0.55), 'Junta índice y medio')),
    I: R(C(0), C(1), C(2), E(3), c(F => lo(F.thOut, 0.3, 0.6), 'Pulgar sobre los dedos, no hacia afuera')),
    K: R(E(0), E(1), C(2), C(3), c(F => hi(F.dIM, 0.3, 0.5), 'Separa índice y medio'),
         c(F => lo(F.dT10, 0.4, 0.65), 'Punta del pulgar entre índice y medio'), c(F => F.up, 'Dedos hacia arriba')),
    L: R(E(0), C(1), C(2), C(3), c(F => F.thOut, 'Saca el pulgar hacia el lado'), c(F => F.up, 'Índice hacia arriba')),
    M: R(...fist, c(F => hi(F.u, 0.0, 0.15) * lo(F.u, 0.5, 0.62), 'Asoma el pulgar entre anular y meñique'),
         c(F => hi(F.thZ, -0.06, 0.04), 'El pulgar va debajo de los dedos')),
    N: R(...fist, c(F => hi(F.u, 0.38, 0.5) * lo(F.u, 0.78, 0.9), 'Asoma el pulgar entre medio y anular'),
         c(F => hi(F.thZ, -0.06, 0.04), 'El pulgar va debajo de los dedos')),
    O: R(Q2(0), Q2(1), c(F => lo(F.dTI, 0.3, 0.5), 'Toca el pulgar con el índice'),
         c(F => lo(F.dTM, 0.4, 0.65), 'Toca el pulgar con el medio')),
    P: R(E(0), E(1), C(2), C(3), c(F => F.down, 'Gira la mano: dedos hacia abajo')),
    Q: R(E(0), C(1), C(2), C(3), c(F => F.down, 'Gira la mano: índice hacia abajo')),
    R: R(E(0), E(1), C(2), C(3), c(F => F.cross, 'Cruza el medio sobre el índice')),
    S: R(...fist, c(F => hi(F.u, 0.2, 0.35) * lo(F.u, 0.95, 1.1), 'Cruza el pulgar por delante'),
         c(F => lo(F.thZ, -0.02, 0.08), 'El pulgar va por delante de los dedos')),
    T: R(...fist, c(F => hi(F.u, 0.68, 0.82) * lo(F.u, 1.15, 1.3), 'Asoma el pulgar entre índice y medio')),
    U: R(E(0), E(1), C(2), C(3), c(F => lo(F.dIM, 0.28, 0.4), 'Junta índice y medio'),
         c(F => 1 - F.cross, 'No cruces los dedos'), c(F => F.up, 'Dedos hacia arriba')),
    V: R(E(0), E(1), C(2), C(3), c(F => hi(F.dIM, 0.36, 0.5), 'Separa índice y medio en V'), c(F => F.up, 'Dedos hacia arriba')),
    W: R(E(0), E(1), E(2), C(3), c(F => hi(F.dIM, 0.33, 0.47), 'Separa los tres dedos'), c(F => F.up, 'Dedos hacia arriba')),
    X: R(c(F => F.hook[0], 'Dobla el índice como gancho'), C(1), C(2), C(3)),
    Y: R(C(0), C(1), C(2), E(3), c(F => F.thOut, 'Saca el pulgar hacia el lado')),
  };

  function evalLetter(k, F) {
    const conds = RULES[k](F);
    let min = 1, hint = '';
    for (const [sc, h] of conds) if (sc < min) { min = sc; hint = h; }
    return { score: min, hint: min < 0.6 ? hint : '' };
  }

  /* Vector para el modo instructor (comparación por vecino más cercano) */
  function vector(l, aspect = 4 / 3) {
    const P = canon(l, aspect), s = len(P[9]) || 1e-6;
    return P.flatMap(p => [p.x / s, p.y / s, p.z / s * 0.5]);
  }
  // Las puntas y el pulgar pesan más: ahí está la diferencia entre letras parecidas
  const WT = Array.from({ length: 21 }, (_, i) => i === 0 ? 0 : [4, 8, 12, 16, 20].includes(i) ? 3 : [3, 7, 11, 15, 19].includes(i) ? 2 : 1);
  const WSUM = WT.reduce((a, b) => a + b, 0);
  function dist(a, b) {
    let t = 0;
    for (let i = 0; i < 21; i++) t += WT[i] * Math.hypot(a[3 * i] - b[3 * i], a[3 * i + 1] - b[3 * i + 1], a[3 * i + 2] - b[3 * i + 2]);
    return t / WSUM;
  }
  const near = (vec, samples) => samples.reduce((m, s) => Math.min(m, dist(vec, s)), Infinity);
  function knn(vec, samples) { return lo(near(vec, samples), 0.08, 0.2); }

  /* Puntaje de todas las letras: grabaciones del instructor tienen prioridad */
  function scoreAll(l, aspect, calib = {}) {
    const F = features(l, aspect), vec = vector(l, aspect), out = {};
    for (const k of Object.keys(RULES)) out[k] = evalLetter(k, F);
    // Grabaciones: reemplazan la regla; si otra letra grabada está más cerca, se penaliza
    const ks = Object.keys(calib).filter(k => calib[k] && calib[k].length);
    const dk = Object.fromEntries(ks.map(k => [k, near(vec, calib[k])]));
    for (const k of ks) {
      const closer = ks.some(o => o !== k && dk[o] < dk[k] * 0.85);
      out[k] = { score: lo(dk[k], 0.08, 0.2) * (closer ? 0.5 : 1), hint: closer ? 'Se parece más a otra letra grabada' : '', calib: true };
    }
    return { out, vec };
  }

  return { features, evalLetter, scoreAll, vector, dist, RULES, hi, lo };
})();
if (typeof module !== 'undefined') module.exports = Core;
