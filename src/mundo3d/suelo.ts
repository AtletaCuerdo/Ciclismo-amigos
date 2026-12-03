/**
 * Carretera nueva, franja de cunetas y pradera junto a ella, terreno lejano y lago.
 */
import * as THREE from 'three';
import { textura } from './archivos';
import { altitud } from '../recorrido/perfil';
import { GLSL_RUIDO, U } from './sombreado';
import {
  CIRCUITO, LONGITUD, alturaTerreno, cajaTramo, cercano, costa, distanciaMar, distanciaRio, hayLago, lago, perfilCuneta, puntoEn, rio,
  suave,
  sinCuneta, talud, RAMALES, PARADAS_AQUI, MEDIO_RAMAL, direccionEn,
} from './mundo';
import { ALTITUD_MAX } from '../recorrido/perfil';

/**
 * Colores del terreno de cada paisaje (en lineal): dos verdes de pradera junto a la carretera y
 * cuatro tipos de parcela lejos (con la parte de parcelas de cada uno), y desde qué distancia de
 * la carretera empiezan los campos.
 */
const PALETAS = {
  colinas: {
    pradera: [[0.06, 0.105, 0.026], [0.135, 0.14, 0.045]],
    campos: [[0.3, 0.22, 0.085], [0.15, 0.095, 0.055], [0.075, 0.12, 0.03], [0.12, 0.13, 0.05]],
    reparto: [0.28, 0.42, 0.75],
    zona: [90, 170],
  },
  // Cereal dorado y paja casi por todas partes, con alguna parcela verde o de tierra
  ribera: {
    pradera: [[0.075, 0.115, 0.03], [0.17, 0.15, 0.05]],
    campos: [[0.36, 0.27, 0.085], [0.3, 0.215, 0.07], [0.08, 0.12, 0.032], [0.17, 0.11, 0.06]],
    reparto: [0.45, 0.72, 0.86],
    zona: [40, 140],
  },
  // Pinar, prados de altura, pedregal y tierra
  sierra: {
    pradera: [[0.045, 0.085, 0.022], [0.09, 0.11, 0.035]],
    campos: [[0.035, 0.065, 0.02], [0.085, 0.11, 0.035], [0.15, 0.14, 0.12], [0.1, 0.075, 0.045]],
    reparto: [0.4, 0.7, 0.85],
    zona: [110, 260],
  },
  // Olivares y viñas sobre tierra rojiza, rastrojo y monte bajo
  costa: {
    pradera: [[0.085, 0.1, 0.035], [0.17, 0.15, 0.06]],
    campos: [[0.24, 0.13, 0.065], [0.28, 0.21, 0.095], [0.085, 0.1, 0.04], [0.32, 0.25, 0.13]],
    reparto: [0.3, 0.55, 0.8],
    zona: [90, 200],
  },
};

export const ANCHO_MEDIO = 4.0; // asfalto de 8 m: dos carriles de 3 m y arcenes de 1 m
const PASO_S = 2.5;
/** La vuelta completa va en trozos de 250 m: la tarjeta gráfica solo dibuja los que se ven. */
const TROZO = 250;

/** Laterales de la franja junto a la carretera (por cada lado). */
const LATERALES = [4.0, 4.5, 5.0, 5.6, 6.25, 6.9, 7.5, 8.5, 10, 12, 14.5, 17.5, 21, 25, 30, 36, 43, 51, 60, 70];
const ULTIMO = LATERALES[LATERALES.length - 1];

/** Altura del suelo en la franja (lateral con signo; + = derecha). */
export function alturaFranja(s: number, lateral: number, p = puntoEn(s, lateral)) {
  const a = Math.abs(lateral);
  // (hasta 20 m manda la carretera: no hace falta calcular el terreno, que es lo caro)
  const base = a <= 20 ? altitud(s) : THREE.MathUtils.lerp(altitud(s), alturaTerreno(p.x, p.z), suave(20, 60, a));
  return base + talud(s, lateral) + perfilCuneta(a) * (1 - sinCuneta(s, lateral)) - (a >= ULTIMO - 0.01 ? 0.25 : 0);
}

function texturas(nombre: string, srgb: boolean, rep: number) {
  return textura(nombre, { srgb, rep, volteada: true });
}

/** Empieza a bajar y descomprimir las texturas del suelo mientras se prepara lo demás (quedan guardadas). */
export function adelantarSuelo() {
  for (const [n, srgb, rep] of [['grava_color', true, 1], ['pradera_color', true, 1 / 3], ['pradera_normal', false, 1 / 3]] as const)
    void texturas(n, srgb, rep).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Carretera
// ---------------------------------------------------------------------------

function geometriaCarretera(S0: number, S1: number) {
  const filas = Math.round((S1 - S0) / PASO_S) + 1;
  const lats = [-ANCHO_MEDIO, -2, 0, 2, ANCHO_MEDIO];
  const pos = new Float32Array(filas * lats.length * 3);
  const uv = new Float32Array(filas * lats.length * 2);
  const p = new THREE.Vector3();
  for (let i = 0; i < filas; i++) {
    const s = S0 + i * PASO_S;
    lats.forEach((l, j) => {
      puntoEn(s, l, p);
      const k = i * lats.length + j;
      // Bombeo: el centro 6 cm más alto para que escurra el agua
      pos.set([p.x, altitud(s) + 0.06 * (1 - (l / ANCHO_MEDIO) ** 2), p.z], k * 3);
      uv.set([l, s], k * 2);
    });
  }
  const idx: number[] = [];
  for (let i = 0; i < filas - 1; i++)
    for (let j = 0; j < lats.length - 1; j++) {
      const a = i * lats.length + j;
      const b = a + lats.length;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

async function crearCarretera() {
  const mat = new THREE.MeshStandardMaterial({
    map: await texturas('asfalto_color', true, 0.25),
    normalMap: await texturas('asfalto_normal', false, 0.25),
    roughnessMap: await texturas('asfalto_rugosidad', false, 0.25),
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 1,
  });
  // Bocas de los ramales y entradas a las paradas: ahí la línea de borde va discontinua
  const huecos = [
    ...RAMALES.map((r) => new THREE.Vector3(r.s, r.lado, MEDIO_RAMAL + 3)),
    ...PARADAS_AQUI.map((p) => new THREE.Vector3(p.s, p.lado, 9)),
  ].slice(0, 12);
  while (huecos.length < 12) huecos.push(new THREE.Vector3(-1e4, 0, 0));
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHuecos = { value: huecos };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMetros;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMetros = uv;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMetros;\nuniform vec3 uHuecos[12];\n' + GLSL_RUIDO)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
float lat = abs(vMetros.x);
vec4 c1 = texture2D(map, vMapUv, -0.6);
vec4 c2 = texture2D(map, vMetros * vec2(0.071, 0.063) + vec2(0.37, 0.11));
float macro = ruido(vMetros * vec2(0.09, 0.02)) * 0.6 + ruido(vMetros * 0.31 + 7.0) * 0.4;
vec3 asf = mix(c1.rgb, c2.rgb, 0.4) * (0.78 + 0.32 * macro) * 0.6;
// Rodadas: algo más oscuras y pulidas por donde pasan los coches
float rod = exp(-pow((lat - 0.9) / 0.35, 2.0)) + exp(-pow((lat - 2.1) / 0.35, 2.0));
asf *= 1.0 - 0.09 * rod;
// Parches de reasfaltado
float parche = smoothstep(0.74, 0.78, ruido(vec2(vMetros.x * 0.3 + 3.0, vMetros.y * 0.045)));
asf = mix(asf, asf * 0.7, parche * 0.85);
// Arcén: algo más claro y con polvo hacia el borde
asf = mix(asf, asf * vec3(1.12, 1.08, 1.0), smoothstep(3.2, 4.0, lat) * 0.6);
// Pintura: líneas de borde continuas y eje discontinuo (3,5 m de línea cada 12 m)
float aa = fwidth(vMetros.x) * 1.3 + 0.004;
float borde = smoothstep(2.95 - aa, 2.95 + aa, lat) * (1.0 - smoothstep(3.10 - aa, 3.10 + aa, lat));
float hueco = 0.0;
for (int i = 0; i < 12; i++)
  hueco = max(hueco, (1.0 - step(uHuecos[i].z, abs(vMetros.y - uHuecos[i].x))) * step(0.0, vMetros.x * uHuecos[i].y));
borde *= mix(1.0, step(0.5, fract(vMetros.y / 2.0)), hueco);
float av = fwidth(vMetros.y) * 1.3 + 0.01;
float tramo = fract(vMetros.y / 12.0) * 12.0;
float eje = (1.0 - smoothstep(0.06 - aa, 0.06 + aa, lat)) * smoothstep(0.0, av, tramo) * (1.0 - smoothstep(3.5 - av, 3.5, tramo));
float gastada = 0.7 + 0.3 * ruido(vMetros * vec2(4.0, 0.9));
float pintura = max(borde, eje) * gastada;
asf = mix(asf, vec3(0.78, 0.78, 0.74), pintura);
diffuseColor.rgb *= asf;
`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor * (1.0 - 0.12 * rod), 0.5, pintura);`,
      );
  };
  const grupo = new THREE.Group();
  grupo.name = 'carretera';
  for (let s = 0; s < LONGITUD; s += TROZO) {
    const malla = new THREE.Mesh(geometriaCarretera(s, Math.min(LONGITUD, s + TROZO)), mat);
    malla.receiveShadow = true;
    grupo.add(malla);
  }
  // Ramales de los cruces: mismo asfalto y líneas, sobre el terreno
  for (const r of RAMALES) {
    const malla = new THREE.Mesh(geometriaRamal(r.s, r.lado, r.largo), mat);
    malla.receiveShadow = true;
    malla.name = 'ramal';
    grupo.add(malla);
  }
  return grupo;
}

/**
 * Carretera que sale del cruce en perpendicular (6,4 m de ancho), del borde de la principal hasta
 * `largo` m. Pegada a la principal va a su altura; luego baja o sube con el terreno (un poco por
 * encima, para que el terreno no la tape entre muestra y muestra).
 */
function geometriaRamal(s: number, lado: number, largo: number) {
  const ancho = [-MEDIO_RAMAL, -MEDIO_RAMAL / 2, 0, MEDIO_RAMAL / 2, MEDIO_RAMAL];
  const p = new THREE.Vector3();
  const f = direccionEn(s);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  let filas = 0;
  for (let t = ANCHO_MEDIO - 0.05; t <= largo + 0.01; t += 3, filas++) {
    for (const u of ancho) {
      puntoEn(s, lado * t, p);
      p.x += f.x * u;
      p.z += f.z * u;
      const k = suave(20, 60, t);
      const y = THREE.MathUtils.lerp(altitud(s + u), alturaTerreno(p.x, p.z), k) + 0.03 + 0.12 * k + 0.05 * (1 - (u / MEDIO_RAMAL) ** 2);
      pos.push(p.x, y, p.z);
      // Como la carretera: x = a lo ancho (las líneas de borde a ±2,95 m), y = metros a lo largo
      uv.push(u, t);
    }
  }
  const n = ancho.length;
  for (let i = 0; i < filas - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j;
      // Que mire hacia arriba vaya hacia donde vaya
      if (lado > 0) idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      else idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------------------
// Terreno (franja junto a la carretera + terreno lejano), mismo material
// ---------------------------------------------------------------------------

async function materialTerreno() {
  const grava = await texturas('grava_color', true, 1);
  const mat = new THREE.MeshStandardMaterial({
    map: await texturas('pradera_color', true, 1 / 3),
    normalMap: await texturas('pradera_normal', false, 1 / 3),
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.95,
  });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.tGrava = { value: grava };
    sh.uniforms.uLago = { value: new THREE.Vector4(lago.x, lago.z, lago.r, lago.nivel) };
    sh.uniforms.uCamara = U.uCamara;
    sh.uniforms.tManchas = U.tManchas;
    sh.uniforms.uManchas = U.uManchas;
    const pal = PALETAS[CIRCUITO.paisaje as keyof typeof PALETAS] ?? PALETAS.colinas;
    const v3 = (c: number[]) => new THREE.Vector3(c[0], c[1], c[2]);
    sh.uniforms.uPradera = { value: pal.pradera.map(v3) };
    sh.uniforms.uCampos = { value: pal.campos.map(v3) };
    sh.uniforms.uReparto = { value: v3(pal.reparto) };
    sh.uniforms.uZonaCampos = { value: new THREE.Vector2(pal.zona[0], pal.zona[1]) };
    // Sierra: roca y pedregal cerca de la cumbre; resto: zonas altas algo más secas
    sh.uniforms.uCima = { value: new THREE.Vector2(CIRCUITO.paisaje === 'sierra' ? ALTITUD_MAX - 50 : 1e5, rio ? rio.ancho / 2 : 0) };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 aZona; attribute vec2 aAgua; attribute float aTalud;\nvarying float vTalud; varying vec3 vZona; varying vec2 vAgua;\nvarying vec2 vMetros;\nvarying float vAltura;',
      )
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMetros = uv; vTalud = aTalud; vZona = aZona; vAgua = aAgua; vAltura = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D tGrava; uniform vec4 uLago; uniform vec3 uCamara; uniform sampler2D tManchas; uniform vec4 uManchas;\nuniform vec3 uPradera[2]; uniform vec3 uCampos[4]; uniform vec3 uReparto; uniform vec2 uZonaCampos; uniform vec2 uCima;\nvarying float vTalud; varying vec3 vZona; varying vec2 vAgua; varying vec2 vMetros; varying float vAltura;\n' + GLSL_RUIDO,
      )
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
vec3 h1 = texture2D(map, vMapUv, -0.5).rgb;
vec3 h2 = texture2D(map, mat2(0.8, -0.6, 0.6, 0.8) * vMetros * 0.061).rgb;
float lum = dot(mix(h1, h2, 0.45), vec3(0.2126, 0.7152, 0.0722));
float detalle = clamp(lum / 0.055, 0.4, 1.8);
// Pradera: verdes con manchas de hierba seca
float n1 = ruido(vMetros * 0.021);
float n2 = ruido(vMetros * 0.13 + 3.0);
vec3 pradera = mix(uPradera[0], uPradera[1], smoothstep(0.35, 0.85, n1 * 0.75 + n2 * 0.25));
pradera *= 0.9 + 0.2 * ruido(vMetros * 0.6);
// Campos lejos: parcelas giradas con setos entre ellas
vec2 q = mat2(0.8, 0.6, -0.6, 0.8) * vMetros;
vec2 tam = vec2(95.0, 150.0);
vec2 cel = floor(q / tam);
float hh = hash12(cel + 13.0);
vec3 campo = hh < uReparto.x ? uCampos[0] : hh < uReparto.y ? uCampos[1] : hh < uReparto.z ? uCampos[2] : uCampos[3];
campo *= 0.85 + 0.3 * ruido(vMetros * 0.05 + hh * 20.0);
vec2 fq = fract(q / tam) * tam;
float seto = 1.0 - smoothstep(1.0, 3.5, min(min(fq.x, tam.x - fq.x), min(fq.y, tam.y - fq.y)));
campo = mix(campo, vec3(0.03, 0.05, 0.015), seto * 0.8);
vec3 base = mix(pradera, campo, smoothstep(uZonaCampos.x, uZonaCampos.y, vZona.z));
// Sierra: roca y pedregal cerca de la cumbre, a manchas
float roca = smoothstep(uCima.x, uCima.x + 120.0, vAltura) * (0.35 + 0.4 * hash12(floor(vMetros / 60.0)));
base = mix(base, vec3(0.2, 0.19, 0.165) * (0.8 + 0.4 * ruido(vMetros * 0.2)), roca);
// Orilla del río: arena y grava
base = mix(base, vec3(0.32, 0.26, 0.17), 1.0 - smoothstep(uCima.y - 2.0, uCima.y + 14.0, vAgua.y));
// Costa: playa de arena donde llega bajo; roca en los acantilados; arena mojada junto al agua
{
  float d = vAgua.x;
  float playa = smoothstep(-75.0, -30.0, d);
  float acant = smoothstep(4.0, 14.0, vAltura) * smoothstep(-60.0, -25.0, d);
  // Arena abajo; roca donde el terreno queda alto sobre el agua (acantilado)
  float alto = smoothstep(8.0, 14.0, vAltura);
  vec3 arena = mix(vec3(0.6, 0.5, 0.32), vec3(0.24, 0.22, 0.19), alto);
  base = mix(base, arena, max(playa * mix(1.0, 0.85, alto), acant));
  base = mix(base, vec3(0.42, 0.36, 0.24), smoothstep(-12.0, -4.0, d) * 0.6);
}
// Orilla del lago: tierra húmeda
float orilla = 1.0 - smoothstep(uLago.w + 0.05, uLago.w + 0.7 + 0.5 * ruido(vMetros * 0.08), vAltura);
base = mix(base, vec3(0.07, 0.06, 0.04), orilla * step(distance(vMetros, uLago.xy), uLago.z + 60.0));
// Talud: roca y tierra en la pared
base = mix(base, mix(vec3(0.17, 0.135, 0.095), vec3(0.24, 0.215, 0.18), ruido(vMetros * 0.9)) * (0.75 + 0.5 * ruido(vMetros * 3.1)), vTalud);
// Cuneta más verde y oscura, arcén de tierra y grava
base = mix(base, base * vec3(0.75, 0.95, 0.7), vZona.y);
// Bajo las copas: más oscuro (cerca ya están las sombras de verdad, así que menos)
float copas = texture2D(tManchas, (vMetros - uManchas.xy) * uManchas.zw).r;
base *= 1.0 - copas * mix(0.3, 0.62, smoothstep(35.0, 75.0, distance(vMetros, uCamara.xz)));
// Lejos, el detalle de la textura se suaviza (sin moaré)
float k = mix(mix(1.0, detalle, 0.85), 1.0, smoothstep(150.0, 600.0, distance(vMetros, uCamara.xz)));
vec3 gr = texture2D(tGrava, vMetros * 0.5).rgb * vec3(0.95, 0.9, 0.82);
diffuseColor.rgb *= mix(base * k, gr, vZona.x);
`,
      );
  };
  return mat;
}

function crearFranja(mat: THREE.Material) {
  const grupo = new THREE.Group();
  grupo.name = 'franja';
  for (let s = 0; s < LONGITUD; s += TROZO) {
    const m = new THREE.Mesh(geometriaFranja(s, Math.min(LONGITUD, s + TROZO)), mat);
    m.receiveShadow = true;
    grupo.add(m);
  }
  return grupo;
}

function geometriaFranja(S0: number, S1: number) {
  const filas = Math.round((S1 - S0) / PASO_S) + 1;
  const lats = [...LATERALES.map((l) => -l).reverse(), ...LATERALES];
  const n = filas * lats.length;
  const pos = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const zona = new Float32Array(n * 3);
  const agua = new Float32Array(n * 2);
  const pared = new Float32Array(n);
  const p = new THREE.Vector3();
  for (let i = 0; i < filas; i++) {
    const s = S0 + i * PASO_S;
    lats.forEach((l, j) => {
      puntoEn(s, l, p);
      const k = i * lats.length + j;
      const a = Math.abs(l);
      pos.set([p.x, alturaFranja(s, l, p), p.z], k * 3);
      uv.set([p.x, p.z], k * 2);
      const grava = a <= 4.0 ? 1 : 1 - suave(4.3, 5.4, a);
      const cuneta = suave(4.8, 5.8, a) * (1 - suave(7.0, 8.5, a));
      zona.set([grava, cuneta, a], k * 3);
      pared[k] = suave(0.3, 1.2, talud(s, l)) * (1 - suave(10.5, 14, a));
      agua.set(datosAgua(p.x, p.z), k * 2);
    });
  }
  const idx: number[] = [];
  const mitad = LATERALES.length;
  for (let i = 0; i < filas - 1; i++)
    for (let j = 0; j < lats.length - 1; j++) {
      if (j === mitad - 1) continue; // debajo de la carretera no hace falta
      const a = i * lats.length + j;
      const b = a + lats.length;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aZona', new THREE.BufferAttribute(zona, 3));
  g.setAttribute('aAgua', new THREE.BufferAttribute(agua, 2));
  g.setAttribute('aTalud', new THREE.BufferAttribute(pared, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Distancia al mar (con signo) y al eje del río, recortadas (para los colores de la orilla). */
function datosAgua(x: number, z: number, c?: ReturnType<typeof cercano>): [number, number] {
  const dm = costa ? Math.max(-500, Math.min(500, distanciaMar(x, z))) : -500;
  const dr = rio ? Math.min(500, distanciaRio(x, z, c ?? cercano(x, z))) : 500;
  return [dm, dr];
}

/** Terreno lejano en baldosas de 480 m (rejilla de 16 m), para toda la vuelta. */
function crearTerrenoLejano(mat: THREE.Material) {
  const caja = cajaTramo();
  const grupo = new THREE.Group();
  grupo.name = 'terreno';
  const B = 480;
  for (let x = caja.min.x; x < caja.max.x; x += B)
    for (let z = caja.min.y; z < caja.max.y; z += B) {
      const m = new THREE.Mesh(geometriaBaldosa(x, z, Math.min(caja.max.x, x + B), Math.min(caja.max.y, z + B)), mat);
      m.receiveShadow = true;
      grupo.add(m);
    }
  return grupo;
}

function geometriaBaldosa(x0: number, z0: number, x1: number, z1: number) {
  const caja = { min: { x: x0, y: z0 }, max: { x: x1, y: z1 } };
  const paso = 16;
  const nx = Math.ceil((caja.max.x - caja.min.x) / paso) + 1;
  const nz = Math.ceil((caja.max.y - caja.min.y) / paso) + 1;
  const pos = new Float32Array(nx * nz * 3);
  const uv = new Float32Array(nx * nz * 2);
  const zona = new Float32Array(nx * nz * 3);
  const agua = new Float32Array(nx * nz * 2);
  for (let i = 0; i < nz; i++)
    for (let j = 0; j < nx; j++) {
      const x = caja.min.x + j * paso;
      const z = caja.min.y + i * paso;
      const c = cercano(x, z);
      // Bajo la franja se hunde un poco: allí manda la franja, más detallada
      const hundir = 1.2 * (1 - suave(ULTIMO - 6, ULTIMO + 16, c.distancia));
      const k = i * nx + j;
      pos.set([x, alturaTerreno(x, z, c) - hundir, z], k * 3);
      uv.set([x, z], k * 2);
      zona.set([0, 0, c.distancia], k * 3);
      agua.set(datosAgua(x, z, c), k * 2);
    }
  const idx: number[] = [];
  for (let i = 0; i < nz - 1; i++)
    for (let j = 0; j < nx - 1; j++) {
      const a = i * nx + j;
      idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aZona', new THREE.BufferAttribute(zona, 3));
  g.setAttribute('aAgua', new THREE.BufferAttribute(agua, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function crearLago() {
  const g = new THREE.CircleGeometry(lago.r + 30, 96);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, materialAgua(0x0b1d1f, 1));
  m.position.set(lago.x, lago.nivel, lago.z);
  m.name = 'lago';
  return m;
}

/**
 * Agua con olas (normales que se mueven con el tiempo) y el cielo reflejado.
 * @param escala tamaño de las olas (el mar, más grandes)
 */
function materialAgua(color: number, escala: number) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.04, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTiempo = U.uTiempo;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTiempo; varying vec3 vMundo;\n' + GLSL_RUIDO)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  vec2 w = vMundo.xz / ${escala.toFixed(2)};
  float t = uTiempo;
  float ax = (ruido(w * 0.35 + vec2(t * 0.30, 0.0)) - 0.5) * 0.10 + (ruido(w * 1.7 - vec2(0.0, t * 0.6)) - 0.5) * 0.06;
  float az = (ruido(w * 0.40 + vec2(5.0, t * 0.25)) - 0.5) * 0.10 + (ruido(w * 1.9 + vec2(t * 0.5, 9.0)) - 0.5) * 0.06;
  normal = normalize((viewMatrix * vec4(normalize(vec3(ax, 1.0, az)), 0.0)).xyz);
}`,
      );
  };
  mat.customProgramCacheKey = () => 'agua' + escala;
  return mat;
}

/** Río: una cinta de agua paralela a la carretera, en trozos de 250 m. */
function crearRio() {
  const grupo = new THREE.Group();
  grupo.name = 'rio';
  if (!rio) return grupo;
  const mat = materialAgua(0x0d2420, 1);
  const lat = rio.lado * rio.distancia;
  const media = rio.ancho / 2 + 6; // algo más ancha: los bordes quedan bajo la orilla
  const p = new THREE.Vector3();
  for (let t0 = -60; t0 < rio.largo + 60; t0 += TROZO) {
    const t1 = Math.min(rio.largo + 60, t0 + TROZO);
    const pos: number[] = [];
    const idx: number[] = [];
    let filas = 0;
    for (let t = t0; t <= t1 + 0.01; t += 5) {
      const s = rio.desde + t;
      for (const d of [-media, media]) {
        puntoEn(s, lat + d, p);
        pos.push(p.x, rio.nivel, p.z);
      }
      filas++;
    }
    for (let i = 0; i < filas - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(idx);
    // Que mire hacia arriba (si el río queda a la izquierda, los triángulos salen al revés)
    g.computeVertexNormals();
    if (g.getAttribute('normal').getY(0) < 0) {
      g.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]]));
      g.computeVertexNormals();
    }
    grupo.add(new THREE.Mesh(g, mat));
  }
  return grupo;
}

/** Mar: un plano grande al nivel 0 (la tierra queda por encima) hasta el horizonte. */
function crearMar() {
  const caja = cajaTramo();
  const c = caja.getCenter(new THREE.Vector2());
  const g = new THREE.PlaneGeometry(16000, 16000, 1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, materialAgua(0x0a2a3a, 2.2));
  // Hacia el mar desde el centro de la vuelta
  m.position.set(c.x + costa!.dx * 5000, 0, c.y + costa!.dz * 5000);
  m.name = 'mar';
  m.receiveShadow = true;
  return m;
}

/** Trozos con su centro, para dibujar solo los que están a una distancia útil. */
const trozosSuelo: { malla: THREE.Mesh; centro: THREE.Vector3; hasta: number }[] = [];

export async function crearSuelo(escena: THREE.Object3D) {
  trozosSuelo.length = 0;
  const mt = await materialTerreno();
  const carretera = await crearCarretera();
  const franja = crearFranja(mt);
  const terreno = crearTerrenoLejano(mt);
  escena.add(carretera, franja, terreno);
  if (hayLago) escena.add(crearLago());
  const rioM = crearRio();
  escena.add(rioM);
  if (costa) escena.add(crearMar());
  // Carretera y franja: hasta 1,6 km (más lejos no se distinguen y el terreno ya está debajo);
  // terreno: hasta donde la niebla lo tapa del todo
  for (const [grupo, hasta] of [[carretera, 1600], [franja, 1600], [terreno, 3400], [rioM, 2500]] as const)
    for (const o of grupo.children) {
      const m = o as THREE.Mesh;
      m.geometry.computeBoundingSphere();
      const e = m.geometry.boundingSphere!;
      trozosSuelo.push({ malla: m, centro: e.center.clone(), hasta: hasta + e.radius });
    }
}

/** Enciende o apaga cada trozo de suelo según la distancia a la cámara (barato: ~300 trozos). */
export function actualizarSuelo(camara: THREE.Vector3) {
  for (const t of trozosSuelo) {
    const dx = t.centro.x - camara.x;
    const dz = t.centro.z - camara.z;
    t.malla.visible = dx * dx + dz * dz < t.hasta * t.hasta;
  }
}
