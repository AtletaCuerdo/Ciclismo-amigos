/**
 * Geometría del mundo para el tramo de prueba: el trazado real de la Vuelta del Lago (copiado
 * de la web en src/origen), la altitud de la carretera, el lago y la altura del terreno.
 * La altura del terreno sigue la misma idea que la web: igual a la carretera cerca de ella,
 * colinas lejos y el hueco del lago.
 */
import * as THREE from 'three';
import { CIRCUITO, LONGITUD_VUELTA_M, SUBIDAS, altitud, enVuelta, pendiente } from '../recorrido/perfil';
export { CIRCUITO };
import { trazadoDe } from '../recorrido/trazado';
import { CRUCES } from '../recorrido/circuitos';
import { PARADAS, LADO_PARADA_M } from '../recorrido/paradas';
import type { TipoParada } from '../entrenamiento/ridecoins';

export const PASO = 5;
/** La vuelta completa (antes era un tramo de prueba de 2 km, del km 7,2 al 9,4). */
const calc_LONGITUD = () => (LONGITUD_VUELTA_M);
export let LONGITUD = calc_LONGITUD();
const calc_TRAMO = () => ({ desde: 0, hasta: LONGITUD });
export let TRAMO = calc_TRAMO();
/** Hasta dónde se genera el paisaje alrededor (m). */
export const MARGEN = 900;

const calc_tr = () => (trazadoDe(CIRCUITO, PASO));
export let tr = calc_tr();

// --- Velódromo (igual que en la web): óvalo con las curvas peraltadas ---
const calc_esVelodromo = () => (CIRCUITO.paisaje === 'velodromo');
export let esVelodromo = calc_esVelodromo();
/** Medidas del óvalo: media recta (h) y radio de las curvas (R). */
const calc_ovalo = () => (CIRCUITO.forma.ovalo
  ? { h: CIRCUITO.forma.ovalo.recta / 2, R: (LONGITUD_VUELTA_M - 2 * CIRCUITO.forma.ovalo.recta) / (2 * Math.PI) }
  : null);
export let ovalo = calc_ovalo();
/** Peralte en cada punto del trazado (pendiente lateral; > 0 sube hacia la derecha). ≈22° en las curvas. */
const calc_peralte = () => ((() => {
  if (!ovalo) return null;
  const n = tr.n;
  const k = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n;
    const b = (i + 1) % n;
    const c = tr.dx[a] * tr.dz[b] - tr.dz[a] * tr.dx[b];
    k[i] = -Math.asin(Math.max(-1, Math.min(1, c))) / (2 * PASO);
  }
  const r = Math.round(25 / PASO);
  const p = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let suma = 0;
    for (let j = -r; j <= r; j++) suma += k[(i + j + n) % n];
    p[i] = Math.max(-0.42, Math.min(0.42, (suma / (2 * r + 1)) * 38));
  }
  return p;
})());
let peralte = calc_peralte();
/** Ancho de la pista del velódromo / 2 (como la carretera de la web: 8 m). */
export const MEDIA_PISTA = 4;
/**
 * Altura que da el peralte a `lateral` m del eje: el borde de dentro se queda a ras y el de fuera
 * sube; más allá de la pista, lo mismo que su borde.
 */
export function alzado(s: number, lateral: number) {
  if (!peralte) return 0;
  const f = enVuelta(s) / PASO;
  const i = Math.floor(f) % tr.n;
  const t = f - Math.floor(f);
  const p = peralte[i] + (peralte[(i + 1) % tr.n] - peralte[i]) * t;
  if (!p) return 0;
  return Math.max(0, (Math.max(-MEDIA_PISTA, Math.min(MEDIA_PISTA, lateral)) + MEDIA_PISTA * Math.sign(p)) * p);
}

export function suave(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Punto de la carretera a la distancia s (m) con desplazamiento lateral (+ = derecha). */
export function puntoEn(s: number, lateral = 0, out = new THREE.Vector3()) {
  const f = enVuelta(s) / PASO;
  const i = Math.floor(f) % tr.n;
  const j = (i + 1) % tr.n;
  const t = f - Math.floor(f);
  const x = tr.x[i] + (tr.x[j] - tr.x[i]) * t;
  const z = tr.z[i] + (tr.z[j] - tr.z[i]) * t;
  let dx = tr.dx[i] + (tr.dx[j] - tr.dx[i]) * t;
  let dz = tr.dz[i] + (tr.dz[j] - tr.dz[i]) * t;
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  // Derecha = (-dz, dx) con el eje Y hacia arriba
  return out.set(x - dz * lateral, altitud(s) + (peralte ? alzado(s, lateral) : 0), z + dx * lateral);
}

/** Dirección de avance (unitaria, horizontal). */
export function direccionEn(s: number, out = new THREE.Vector3()) {
  const a = puntoEn(s - 2);
  const b = puntoEn(s + 2);
  return out.set(b.x - a.x, 0, b.z - a.z).normalize();
}

// --- Lago (igual que en la web). Sin lago: radio 0 y muy lejos ---
const calc_lagoDef = () => (CIRCUITO.lago);
let lagoDef = calc_lagoDef();
const calc_hayLago = () => (!!lagoDef);
export let hayLago = calc_hayLago();
const calc_lago = () => ((() => {
  if (!lagoDef) return { x: 1e7, z: 1e7, r: 0, nivel: -1000 };
  const il = Math.round(lagoDef.s / PASO) % tr.n;
  const hx = tr.centroX - tr.x[il];
  const hz = tr.centroZ - tr.z[il];
  const hl = Math.hypot(hx, hz) || 1;
  return {
    x: tr.x[il] + (hx / hl) * lagoDef.distancia,
    z: tr.z[il] + (hz / hl) * lagoDef.distancia,
    r: lagoDef.r,
    nivel: altitud(lagoDef.s) - 2,
  };
})());
export let lago = calc_lago();

// --- Río (igual que en la web): por fuera de la vuelta, con el agua algo por debajo del punto más
// bajo de su tramo ---
const calc_rio = () => ((() => {
  const r = CIRCUITO.rio;
  if (!r) return null;
  const desde = r.desde * 1000;
  const hasta = r.hasta * 1000;
  const largo = hasta > desde ? hasta - desde : hasta + LONGITUD_VUELTA_M - desde;
  const i = Math.round(enVuelta(desde + largo / 2) / PASO) % tr.n;
  const haciaCentro = (tr.centroX - tr.x[i]) * -tr.dz[i] + (tr.centroZ - tr.z[i]) * tr.dx[i];
  let minimo = Infinity;
  for (let s = 0; s <= largo; s += 50) minimo = Math.min(minimo, altitud(desde + s));
  return { lado: haciaCentro > 0 ? -1 : 1, distancia: r.distancia, ancho: r.ancho, nivel: minimo - 1.5, desde, hasta, largo };
})());
export let rio = calc_rio();

/** ¿Está el metro s de la vuelta en el tramo con río? */
export function tramoConRio(s: number) {
  if (!rio) return false;
  const x = enVuelta(s);
  return rio.hasta > rio.desde ? x >= rio.desde && x <= rio.hasta : x >= rio.desde || x <= rio.hasta;
}

// --- Costa (igual que en la web): el mar queda hacia (dx, dz) y la orilla es u = orilla(v), con u
// la distancia hacia el mar y v a lo largo de la costa (tabla cada 40 m) ---
const calc_costa = () => ((() => {
  const mar = CIRCUITO.mar;
  if (!mar) return null;
  let mx = 0;
  let mz = 0;
  let n = 0;
  for (let km = mar.desde; km <= mar.hasta; km += 0.25) {
    const i = Math.round((km * 1000) / PASO) % tr.n;
    mx += tr.x[i];
    mz += tr.z[i];
    n++;
  }
  let dx = mx / n - tr.centroX;
  let dz = mz / n - tr.centroZ;
  const l = Math.hypot(dx, dz) || 1;
  dx /= l;
  dz /= l;
  const paso = 40;
  let vMin = Infinity;
  let vMax = -Infinity;
  for (let i = 0; i < tr.n; i++) {
    const v = -tr.x[i] * dz + tr.z[i] * dx;
    vMin = Math.min(vMin, v);
    vMax = Math.max(vMax, v);
  }
  const v0 = vMin - 6000;
  const nb = Math.ceil((vMax + 6000 - v0) / paso) + 1;
  const env = new Float32Array(nb).fill(-Infinity);
  for (let i = 0; i < tr.n; i++) {
    const u = tr.x[i] * dx + tr.z[i] * dz;
    const b = Math.round((-tr.x[i] * dz + tr.z[i] * dx - v0) / paso);
    env[b] = Math.max(env[b], u);
  }
  const maxV = new Float32Array(nb).fill(-Infinity);
  for (let b = 0; b < nb; b++) for (let k = -4; k <= 4; k++) if (env[b + k] !== undefined) maxV[b] = Math.max(maxV[b], env[b + k]);
  let primero = -1;
  let ultimo = -1;
  for (let b = 0; b < nb; b++)
    if (maxV[b] > -Infinity) {
      if (primero < 0) primero = b;
      ultimo = b;
    }
  for (let b = 0; b < nb; b++) {
    if (b < primero) maxV[b] = maxV[primero] - 0.35 * (primero - b) * paso;
    if (b > ultimo) maxV[b] = maxV[ultimo] - 0.35 * (b - ultimo) * paso;
  }
  const orilla = new Float32Array(nb);
  for (let b = 0; b < nb; b++) {
    let suma = 0;
    let cuenta = 0;
    for (let k = -5; k <= 5; k++) {
      const v = maxV[b + k];
      if (v === undefined) continue;
      suma += v;
      cuenta++;
    }
    const v = v0 + b * paso;
    orilla[b] = Math.max(maxV[b] + 30, suma / cuenta + 38) + 22 * (0.5 + 0.5 * Math.sin(v / 170)) + 10 * (0.5 + 0.5 * Math.sin(v / 61 + 2));
  }
  return { dx, dz, v0, paso, orilla };
})());
export let costa = calc_costa();

/** Distancia con signo a la orilla del mar: positiva mar adentro, negativa tierra adentro (−∞ sin costa). */
export function distanciaMar(x: number, z: number) {
  const c = costa;
  if (!c) return -Infinity;
  const u = x * c.dx + z * c.dz;
  const t = Math.min(c.orilla.length - 1.001, Math.max(0, (-x * c.dz + z * c.dx - c.v0) / c.paso));
  const b = Math.floor(t);
  return u - (c.orilla[b] + (c.orilla[b + 1] - c.orilla[b]) * (t - b));
}

// --- Montaña: el paisaje lejano sube y baja con la carretera (si no, el puerto iría por encima de
// todo). Puntos de la carretera cada 200 m con su altitud ---
const calc_muestrasRegion = () => ((() => {
  if (CIRCUITO.paisaje !== 'sierra') return null;
  const paso = Math.round(200 / PASO);
  const n = Math.floor(tr.n / paso);
  const m = { x: new Float32Array(n), z: new Float32Array(n), h: new Float32Array(n) };
  for (let k = 0; k < n; k++) {
    m.x[k] = tr.x[k * paso];
    m.z[k] = tr.z[k * paso];
    m.h[k] = altitud(k * paso * PASO);
  }
  return m;
})());
let muestrasRegion = calc_muestrasRegion();

/** Relieve lejos de la carretera: colinas y, en montaña, sobre la altitud de la carretera cercana. */
export function fondo(x: number, z: number) {
  const m = muestrasRegion;
  if (!m) return colinas(x, z);
  let suma = 0;
  let pesos = 0;
  for (let k = 0; k < m.h.length; k++) {
    const d2 = (x - m.x[k]) ** 2 + (z - m.z[k]) ** 2 + 150 * 150;
    const w = 1 / (d2 * Math.sqrt(d2));
    suma += w * m.h[k];
    pesos += w;
  }
  return suma / pesos + colinas(x, z);
}

/** Colinas del paisaje lejos de la carretera (misma fórmula que la web). */
export function colinas(x: number, z: number) {
  const { base, escala } = CIRCUITO.relieve;
  return (
    base +
    escala *
      (38 * Math.sin(x / 700 + 1) * Math.cos(z / 560) +
        18 * Math.sin((x + z) / 260) +
        8 * Math.cos((x - 2 * z) / 130) +
        3 * Math.sin(x / 41) * Math.cos(z / 37))
  );
}

// --- Punto de carretera más cercano, para toda la vuelta ---
// Los puntos de la carretera (cada 5 m) se reparten en una rejilla de celdas de 100 m: para un
// punto solo se miran las celdas de alrededor. Además, una rejilla gruesa (50 m) con la distancia
// aproximada a la carretera descarta al momento lo que queda lejos (más de 450 m).
const calc_cuantos = () => (tr.n);
let cuantos = calc_cuantos();
const calc_rx = () => (tr.x);
let rx = calc_rx();
const calc_rz = () => (tr.z);
let rz = calc_rz();
const CELDA = 100;
const calc_celdas = () => (new Map<number, number[]>());
let celdas = calc_celdas();
const claveCelda = (i: number, j: number) => i * 100003 + j;
function rellenar1() {
for (let k = 0; k < cuantos; k++) {
  const c = claveCelda(Math.floor(rx[k] / CELDA), Math.floor(rz[k] / CELDA));
  let l = celdas.get(c);
  if (!l) celdas.set(c, (l = []));
  l.push(k);
}
}
rellenar1();

export interface Cercano {
  distancia: number;
  alt: number;
  s: number;
}

const LEJOS = 450;
function buscar(x: number, z: number): Cercano | null {
  const ci = Math.floor(x / CELDA);
  const cj = Math.floor(z / CELDA);
  let mejor = -1;
  let md = Infinity;
  for (let r = 0; r <= Math.ceil(LEJOS / CELDA) + 1; r++) {
    for (let i = ci - r; i <= ci + r; i++)
      for (let j = cj - r; j <= cj + r; j++) {
        if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue; // solo el anillo r
        const l = celdas.get(claveCelda(i, j));
        if (!l) continue;
        for (const k of l) {
          const d = (x - rx[k]) ** 2 + (z - rz[k]) ** 2;
          if (d < md) {
            md = d;
            mejor = k;
          }
        }
      }
    // Lo que quede en anillos más lejanos está al menos a r celdas
    if (mejor >= 0 && Math.sqrt(md) <= r * CELDA) break;
  }
  if (mejor < 0) return null;
  // Proyección sobre los dos tramos vecinos: distancia y altitud continuas (sin escalones)
  let dist = Math.sqrt(md);
  let s = mejor * PASO;
  for (const k0 of [mejor - 1, mejor]) {
    const k = (k0 + cuantos) % cuantos;
    const k1 = (k + 1) % cuantos;
    const ax = rx[k], az = rz[k];
    const bx = rx[k1] - ax, bz = rz[k1] - az;
    const l2 = bx * bx + bz * bz || 1;
    const t = Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / l2));
    const d = Math.hypot(x - ax - bx * t, z - az - bz * t);
    if (d <= dist) {
      dist = d;
      s = k * PASO + t * PASO;
    }
  }
  return { distancia: dist, alt: altitud(s), s: enVuelta(s) };
}

// Rejilla gruesa de distancias a la carretera (para descartar rápido lo lejano)
const calc_caja0 = () => (new THREE.Box2().setFromPoints(Array.from({ length: cuantos }, (_, k) => new THREE.Vector2(rx[k], rz[k]))).expandByScalar(MARGEN + 200));
let caja0 = calc_caja0();
const GRUESA = 50;
const calc_gx0 = () => (caja0.min.x);
let gx0 = calc_gx0();
const calc_gz0 = () => (caja0.min.y);
let gz0 = calc_gz0();
const calc_gnx = () => (Math.ceil((caja0.max.x - gx0) / GRUESA) + 1);
let gnx = calc_gnx();
const calc_gnz = () => (Math.ceil((caja0.max.y - gz0) / GRUESA) + 1);
let gnz = calc_gnz();
const calc_gruesa = () => (new Float32Array(gnx * gnz));
let gruesa = calc_gruesa();
function rellenar2() {
for (let i = 0; i < gnz; i++)
  for (let j = 0; j < gnx; j++) gruesa[i * gnx + j] = buscar(gx0 + j * GRUESA, gz0 + i * GRUESA)?.distancia ?? 1e4;
}
rellenar2();

/** Distancia aproximada (±35 m) a la carretera, muy rápida. */
export function distanciaAproximada(x: number, z: number) {
  const j = Math.round((x - gx0) / GRUESA);
  const i = Math.round((z - gz0) / GRUESA);
  if (i < 0 || j < 0 || i >= gnz || j >= gnx) return 1e4;
  return gruesa[i * gnx + j];
}

/** Punto de carretera más cercano (distancia, altitud y s). Lejos de la carretera, aproximado. */
export function cercano(x: number, z: number): Cercano {
  if (distanciaAproximada(x, z) > LEJOS + 40) return { distancia: 1e3, alt: colinas(x, z), s: -1 };
  return buscar(x, z) ?? { distancia: 1e3, alt: colinas(x, z), s: -1 };
}

/** Altura del terreno: igual a la carretera cerca de ella, colinas lejos y el hueco del lago. */
export function alturaTerreno(x: number, z: number, c = cercano(x, z)) {
  const w = suave(30, 300, c.distancia);
  let h = c.alt * (1 - w) + (w > 0 ? fondo(x, z) * w : 0);
  const dl = Math.hypot(x - lago.x, z - lago.z);
  if (dl < lago.r + 90) {
    const f = lago.nivel - 3 - 4 * (1 - dl / (lago.r + 90));
    h = THREE.MathUtils.lerp(f, h, suave(lago.r - 20, lago.r + 90, dl));
  }
  if (rio) {
    const dr = distanciaRio(x, z, c);
    const mitad = rio.ancho / 2;
    if (dr < mitad + 34) h = THREE.MathUtils.lerp(rio.nivel - 2.5, h, suave(mitad - 4, mitad + 34, dr));
  }
  if (costa) {
    const d = distanciaMar(x, z);
    if (d > -220) {
      // Hacia la orilla el terreno baja hasta la playa (o cae en acantilado si la carretera va
      // alta); mar adentro, el fondo
      const cs = d < 0 ? THREE.MathUtils.lerp(h, 0.5, suave(-200, 0, d) ** 1.6) : 0.5 - Math.min(30, 3 + d * 0.1);
      h = THREE.MathUtils.lerp(h, cs, suave(30, 48, c.distancia));
    }
    if (d < -6) h = Math.max(h, 0.8); // tierra adentro, nunca bajo el nivel del mar
  }
  return h;
}

/** Distancia (m) de un punto al eje del río (Infinity si no hay río ahí). */
export function distanciaRio(x: number, z: number, c = cercano(x, z)) {
  if (!rio || c.s < 0 || c.distancia > rio.distancia + rio.ancho + 80) return Infinity;
  if (!tramoConRio(c.s)) return Infinity;
  const i = Math.round(c.s / PASO) % tr.n;
  const lateral = (x - tr.x[i]) * -tr.dz[i] + (z - tr.z[i]) * tr.dx[i];
  return Math.abs(lateral - rio.lado * rio.distancia);
}

/** ¿Hay agua (lago, río o mar con su playa) a menos de `margen` m? */
export function enLago(x: number, z: number, margen = 12) {
  if (Math.hypot(x - lago.x, z - lago.z) < lago.r + margen) return true;
  if (costa && distanciaMar(x, z) > -margen - 25) return true;
  return !!rio && distanciaRio(x, z) < rio.ancho / 2 + margen;
}

// --- Paradas (gasolinera, cafetería, bar y fisio) y ramales de los cruces, como en la web ---
const pv = new THREE.Vector3();
/**
 * Paradas: a la derecha de la marcha y, si ahí hay agua, a la izquierda (igual que la web). El
 * centro del edificio, a LADO_PARADA_M + 4 m del eje; la fachada mira a la carretera.
 */
const calc_PARADAS_AQUI = (): { tipo: TipoParada; s: number; lado: 1 | -1; x: number; z: number }[] => ((PARADAS[CIRCUITO.id] ?? []).map((p) => {
  const s = p.km * 1000;
  puntoEn(s, LADO_PARADA_M + 4, pv);
  const lado: 1 | -1 = enLago(pv.x, pv.z, 8) ? -1 : 1;
  puntoEn(s, lado * (LADO_PARADA_M + 4), pv);
  return { tipo: p.tipo, s, lado, x: pv.x, z: pv.z };
}));
export let PARADAS_AQUI = calc_PARADAS_AQUI();

/**
 * Ramales de los cruces: carretera que sale en perpendicular hacia el otro circuito. En la web
 * es un trozo de 28 m; aquí sigue 140 m por el terreno (se pierde entre los árboles), salvo que
 * antes llegue al agua.
 */
const calc_RAMALES = (): { s: number; lado: 1 | -1; largo: number; destino: string }[] => ([]);
export let RAMALES = calc_RAMALES();
function rellenar3() {
for (const cr of CRUCES[CIRCUITO.id] ?? []) {
  if (CIRCUITO.paisaje === 'velodromo') break; // en el velódromo no hay salidas en el Taller
  for (const [lado, salida] of [[-1, cr.izquierda], [1, cr.derecha]] as const) {
    if (!salida) continue;
    const s = cr.km * 1000;
    let largo = 4;
    while (largo < 140) {
      puntoEn(s, lado * (largo + 4), pv);
      if (enLago(pv.x, pv.z, 6)) break;
      largo += 4;
    }
    RAMALES.push({ s, lado, largo, destino: salida.circuito });
  }
}
}
rellenar3();
/** Medio ancho del ramal (m). */
export const MEDIO_RAMAL = 3.2;

/** Extremos de cada ramal (calculados una vez: esto se pregunta cientos de miles de veces). */
const calc_extremosRamal = () => (RAMALES.map((r) => ({ a: puntoEn(r.s, r.lado * 3.5), b: puntoEn(r.s, r.lado * r.largo) })));
let extremosRamal = calc_extremosRamal();

/** Distancia de (x, z) al eje de un ramal (Infinity si queda fuera de su largo). */
function distanciaRamal(i: number, x: number, z: number) {
  const { a, b } = extremosRamal[i];
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz);
  if (t < -0.05 || t > 1.05) return Infinity;
  return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
}

/**
 * Altura de la calzada de un ramal a `t` m del eje de la principal. En el velódromo: por fuera,
 * llano (túnel); por dentro, la rampa que baja al paso subterráneo (ver RAMPA en velodromo.ts).
 */
export const RAMPA_VEL = { desde: 16, hasta: 46, baja: 4.6 };
export function alturaRamal(s: number, t: number, x: number, z: number, lado: number) {
  if (esVelodromo) return altitud(s) + (lado < 0 ? -RAMPA_VEL.baja * Math.min(1, Math.max(0, (t - RAMPA_VEL.desde) / (RAMPA_VEL.hasta - RAMPA_VEL.desde))) : 0);
  const k = suave(20, 60, t);
  return THREE.MathUtils.lerp(altitud(s), alturaTerreno(x, z), k) + 0.06 + 0.12 * k;
}

/** ¿Está (x, z) en el sitio de una parada o encima de un ramal? (ahí no van árboles ni nada) */
export function reservado(x: number, z: number, margen = 0) {
  for (const p of PARADAS_AQUI) if (Math.hypot(x - p.x, z - p.z) < 17 + margen) return true;
  for (let i = 0; i < RAMALES.length; i++) if (distanciaRamal(i, x, z) < MEDIO_RAMAL + 2.5 + margen) return true;
  return false;
}

/** Agua o sitio reservado. */
export function ocupado(x: number, z: number, margen = 12) {
  return enLago(x, z, margen) || reservado(x, z);
}

/**
 * Cuánto se quita la cuneta (0-1) en s / lateral: delante de las paradas y donde sale un ramal,
 * el terreno va a ras de la carretera.
 */
export function sinCuneta(s: number, lateral: number) {
  let f = 0;
  for (const p of PARADAS_AQUI)
    if (Math.sign(lateral) === p.lado) f = Math.max(f, 1 - suave(10, 15, Math.abs(enVuelta(s - p.s + LONGITUD_VUELTA_M / 2) - LONGITUD_VUELTA_M / 2)));
  for (const r of RAMALES)
    if (Math.sign(lateral) === r.lado) f = Math.max(f, 1 - suave(MEDIO_RAMAL + 1, MEDIO_RAMAL + 5, Math.abs(enVuelta(s - r.s + LONGITUD_VUELTA_M / 2) - LONGITUD_VUELTA_M / 2)));
  return f;
}

/**
 * Subidas cronometradas con su nombre. Como en la web, los nombres se reparten solo entre las que
 * llegan a `desnivelSegmento` (no entre todas las de SUBIDAS).
 */
export function subidasConNombre() {
  return SUBIDAS.filter((t) => t.desnivel >= CIRCUITO.desnivelSegmento).map((t, i) => ({
    ...t,
    nombre:
      CIRCUITO.nombresSubidas?.[i] ||
      (t.desnivel >= 60 ? (CIRCUITO.nombrePuerto ?? 'Puerto') : `Repecho del km ${(t.inicio / 1000).toFixed(1).replace('.', ',')}`),
  }));
}

// --- Taludes (como en la web): en rampas de más del 2,5 %, la ladera sube a un lado de la carretera:
// a la derecha subiendo y a la izquierda bajando; más alta cuanto más dura es la rampa ---
const PASO_TALUD = 10;
const calc_taludes = () => ((() => {
  const n = Math.round(LONGITUD_VUELTA_M / PASO_TALUD);
  const der = new Float32Array(n), izq = new Float32Array(n);
  if (esVelodromo) return { n, der, izq };
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const s = i * PASO_TALUD;
    const g = pendiente(s);
    const lado = g > 0 ? 1 : -1;
    puntoEn(s, lado * 18, p);
    if (enLago(p.x, p.z, 25)) continue; // no tapar el agua
    (lado > 0 ? der : izq)[i] = Math.min(4.5, Math.max(0, (Math.abs(g) - 2.5) * 1.3));
  }
  // Nace y muere poco a poco (media de ±60 m)
  const alisar = (a: Float32Array) => a.map((_, i) => { let t = 0; for (let d = -6; d <= 6; d++) t += a[(i + d + n) % n]; return t / 13; });
  return { n, der: alisar(der), izq: alisar(izq) };
})());
let taludes = calc_taludes();
/** Altura (m) que añade el talud en s / lateral. */
export function talud(s: number, lateral: number) {
  const a = Math.abs(lateral);
  if (a < 7.4 || a > 26) return 0;
  const l = lateral > 0 ? taludes.der : taludes.izq;
  const f = enVuelta(s) / PASO_TALUD;
  const i = Math.floor(f) % taludes.n;
  const h = l[i] + (l[(i + 1) % taludes.n] - l[i]) * (f - Math.floor(f));
  if (h < 0.02) return 0;
  return h * suave(7.4, 10.8, a) * (1 - suave(15, 26, a)) * (1 - sinCuneta(s, lateral));
}
/** Lo mismo para un punto del mapa (con su punto de carretera más cercano). */
export function taludEnPunto(x: number, z: number, c = cercano(x, z)) {
  if (c.s < 0 || c.distancia < 7.4 || c.distancia > 26) return 0;
  const i = Math.round(enVuelta(c.s) / PASO) % tr.n;
  const lado = (x - tr.x[i]) * -tr.dz[i] + (z - tr.z[i]) * tr.dx[i] > 0 ? 1 : -1;
  return talud(c.s, lado * c.distancia);
}

/** Perfil transversal junto a la carretera: arcén de tierra y cuneta (respecto a la carretera). */
export function perfilCuneta(lateralAbs: number) {
  if (lateralAbs <= 4.0) return 0;
  if (lateralAbs <= 5.0) return -0.06 - (lateralAbs - 4.0) * 0.08;
  // Cuneta suave de 2,5 m con fondo a -0,45 m
  const t = (lateralAbs - 5.0) / 2.5;
  if (t <= 1) return -0.14 - 0.31 * Math.sin(Math.PI * t) - 0.0 * t;
  return -0.14 * (1 - suave(7.5, 12, lateralAbs));
}

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function aleatorio(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Ruido suave 2D (valor), 0..1. */
export function ruido(x: number, z: number) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const h = (a: number, b: number) => {
    let n = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = h(xi, zi) + (h(xi + 1, zi) - h(xi, zi)) * u;
  const b = h(xi, zi + 1) + (h(xi + 1, zi + 1) - h(xi, zi + 1)) * u;
  return a + (b - a) * v;
}

export function fbm(x: number, z: number) {
  return ruido(x, z) * 0.55 + ruido(x * 2.1 + 17, z * 2.1 - 9) * 0.3 + ruido(x * 4.3 - 5, z * 4.3 + 3) * 0.15;
}

/** Caja que abarca toda la vuelta con su margen. */
export function cajaTramo() {
  const caja = new THREE.Box2().setFromPoints(Array.from({ length: cuantos }, (_, k) => new THREE.Vector2(rx[k], rz[k])));
  caja.expandByScalar(MARGEN);
  return caja;
}

// --- Cortijos (casas de campo) ---
// Unos pocos repartidos por la vuelta, en zonas abiertas, a 140-320 m de la carretera. Se calculan
// aquí para que los árboles dejen su sitio libre (ver vegetacion.ts).
const calc_CORTIJOS = (): { x: number; z: number; giro: number; variante: number }[] => ((() => {
  const rnd = aleatorio(808);
  const lista: { x: number; z: number; giro: number; variante: number }[] = [];
  if (esVelodromo) return lista; // tapados por las gradas: ni se calculan
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let s = 600; s < LONGITUD; s += 900 + rnd() * 900) {
    for (let intento = 0; intento < 8; intento++) {
      const lado = rnd() < 0.5 ? -1 : 1;
      const lat = lado * (140 + rnd() * 180);
      puntoEn(s, lat, p);
      if (enLago(p.x, p.z, 60) || reservado(p.x, p.z, 40)) continue;
      if (fbm(p.x / 210, p.z / 210) > 0.47) continue; // en pleno bosque, no
      const c = cercano(p.x, p.z);
      if (c.distancia < 120) continue; // demasiado cerca de otro tramo de carretera
      direccionEn(s, d);
      // De frente (más o menos) a la carretera
      lista.push({ x: p.x, z: p.z, giro: Math.atan2(d.x, d.z) + (rnd() - 0.5) * 0.6, variante: Math.floor(rnd() * 3) });
      break;
    }
  }
  // Caseríos: grupos de casas a la vista de la carretera; el primero, con campanario (variante 3)
  let caserios = 0;
  for (let intento = 0; intento < 300 && caserios < 4; intento++) {
    const s = rnd() * LONGITUD;
    puntoEn(s, (rnd() < 0.5 ? -1 : 1) * (130 + rnd() * 180), p);
    const cx = p.x, cz = p.z;
    if (cercano(cx, cz).distancia < 125 || enLago(cx, cz, 80) || reservado(cx, cz, 60)) continue;
    const desnivel = Math.abs(alturaTerreno(cx + 25, cz) - alturaTerreno(cx - 25, cz)) + Math.abs(alturaTerreno(cx, cz + 25) - alturaTerreno(cx, cz - 25));
    if (desnivel > 9 || lista.some((c) => Math.hypot(c.x - cx, c.z - cz) < 90)) continue;
    direccionEn(s, d);
    const giro = Math.atan2(d.x, d.z);
    if (caserios === 0) lista.push({ x: cx, z: cz, giro, variante: 3 });
    const cuantas = 3 + Math.floor(rnd() * 3);
    for (let k = 0; k < cuantas; k++) {
      const a = (k / cuantas) * Math.PI * 2 + rnd() * 0.6;
      const x = cx + Math.cos(a) * 34, z = cz + Math.sin(a) * 34;
      if (cercano(x, z).distancia < 90 || enLago(x, z, 30)) continue;
      lista.push({ x, z, giro: giro + (rnd() < 0.5 ? 0 : Math.PI / 2), variante: Math.floor(rnd() * 3) });
    }
    caserios++;
  }
  return lista;
})());
export let CORTIJOS = calc_CORTIJOS();

/** ¿Hay un cortijo a menos de `r` metros? */
export function cercaDeCortijo(x: number, z: number, r = 26) {
  for (const c of CORTIJOS) if ((c.x - x) ** 2 + (c.z - z) ** 2 < r * r) return true;
  return false;
}

/**
 * Recalcula todo lo que depende del circuito (hay que llamar antes a `usarCircuito`). Así se cambia
 * de circuito sin recargar la página: quien importa estos valores ve siempre los actuales, porque
 * los módulos exportan enlaces vivos (`export let`). El orden importa: cada uno usa los de antes.
 */
export function prepararMundo() {
  LONGITUD = calc_LONGITUD();
  TRAMO = calc_TRAMO();
  tr = calc_tr();
  esVelodromo = calc_esVelodromo();
  ovalo = calc_ovalo();
  peralte = calc_peralte();
  lagoDef = calc_lagoDef();
  hayLago = calc_hayLago();
  lago = calc_lago();
  rio = calc_rio();
  costa = calc_costa();
  muestrasRegion = calc_muestrasRegion();
  cuantos = calc_cuantos();
  rx = calc_rx();
  rz = calc_rz();
  celdas = calc_celdas();
  rellenar1();
  caja0 = calc_caja0();
  gx0 = calc_gx0();
  gz0 = calc_gz0();
  gnx = calc_gnx();
  gnz = calc_gnz();
  gruesa = calc_gruesa();
  rellenar2();
  PARADAS_AQUI = calc_PARADAS_AQUI();
  RAMALES = calc_RAMALES();
  rellenar3();
  extremosRamal = calc_extremosRamal();
  taludes = calc_taludes();
  CORTIJOS = calc_CORTIJOS();
}
