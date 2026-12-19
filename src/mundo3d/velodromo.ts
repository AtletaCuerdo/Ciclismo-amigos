/**
 * Velódromo «Juan sin cabra» (5.º circuito de la web): óvalo de 1 km con las curvas peraltadas
 * (~22°), pista de hormigón con sus líneas, valla con publicidad, gradas escalonadas con bancos,
 * público sentado (con la ola), torres de focos y el nombre en lo alto.
 *
 * REGLA DE ORO (lo que pasó en la web: el velódromo iba a saltos por dibujar miles de árboles
 * tapados por las gradas): LO QUE NO SE VE, NO SE PONE. Todas las cámaras van dentro de la pista
 * y la más alta (10 m) queda por debajo del borde de las gradas (12,4 m + peralte), así que de
 * fuera no se ve nada: ni terreno, ni árboles, ni casas, ni pájaros. Tampoco se hacen las caras
 * de las gradas que dan hacia fuera ni lo de debajo.
 */
import * as THREE from 'three';
import { LONGITUD, MEDIA_PISTA, aleatorio, alzado, direccionEn, ovalo, puntoEn, tr } from './mundo';
import { altitud } from '../recorrido/perfil';
import { CIRCUITO } from '../recorrido/perfil';
import { CRUCES, circuitoPorId } from '../recorrido/circuitos';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { cargarLogos, logoCargado, logoReforzado, logoRideCrew } from './ciclista/equipaciones';
import { AJUSTES } from './ajustes';
import { ANUNCIOS, dibujarAnuncio } from './anuncios';
import { Gentio, matrizPersona, type Persona } from './publico';

let L = LONGITUD;
const AZUL = '#1d4f91';
const LETRA = (px: number) => `italic 900 ${px}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;

// --- Medidas de las gradas (lateral = m desde el centro de la pista, hacia fuera) ---
const VALLA = MEDIA_PISTA + 0.05;
const FRENTE = 4.3; // muro de delante
const PASILLO = 1.3; // altura del pasillo de la primera fila
const FILAS = 20;
const FONDO_FILA = 1.0;
const SUBE_FILA = 0.5;
const BANCO = 0.42; // altura del banco sobre el suelo de su fila
const PRIMERA = 5.0; // lateral donde empieza la primera fila
const ATRAS = PRIMERA + FILAS * FONDO_FILA; // muro de atrás
const suelo = (k: number) => PASILLO + SUBE_FILA * (k + 1);
const ALTO_GRADAS = suelo(FILAS - 1) + BANCO;

// --- Salidas (las de la web: dos cruces en la recta de enfrente, km 0,46 y 0,54) ---
// Por fuera, un túnel bajo las gradas (la grada sigue por encima); por dentro, una rampa que baja
// a un paso subterráneo. Así se sale como en la web sin que se vea nada de fuera.
const calSalidas = () => (CRUCES[CIRCUITO.id] ?? []).map((c) => ({
  s: c.km * 1000,
  dentro: c.izquierda ? circuitoPorId(c.izquierda.circuito).nombre : null,
  fuera: c.derecha ? circuitoPorId(c.derecha.circuito).nombre : null,
}));
let SALIDAS = calSalidas();
/** Medio ancho de la boca del túnel (m, a lo largo de la pista) y su altura. */
const HUECO_T = 4.4;
const ALTO_T = 4.2;
/** Fondo del túnel de fuera y de la rampa de dentro (laterales). */
const FONDO_T = ATRAS + 12;
const RAMPA = { desde: -16, hasta: -46, baja: 4.6 };
/** ¿El punto s de la vuelta está en la boca de una salida? */
const enSalida = (s: number, margen = 0) => SALIDAS.some((x) => Math.abs(s - x.s) < HUECO_T + margen);
/** Puntos de la vuelta entre a y b (con a y b). */
const entre = (puntos: number[], a: number, b: number) => [a, ...puntos.filter((s) => s > a + 0.2 && s < b - 0.2), b];
/** Tramos de la vuelta: los que no son boca de salida y los que sí. */
function tramosVuelta(): { a: number; b: number; salida: boolean }[] {
  const lista: { a: number; b: number; salida: boolean }[] = [];
  let desde = 0;
  for (const x of [...SALIDAS].sort((p, q) => p.s - q.s)) {
    lista.push({ a: desde, b: x.s - HUECO_T, salida: false }, { a: x.s - HUECO_T, b: x.s + HUECO_T, salida: true });
    desde = x.s + HUECO_T;
  }
  lista.push({ a: desde, b: L, salida: false });
  return lista;
}

/**
 * Puntos de la vuelta donde hace falta poner una sección: en las rectas, cada 25 m; en las curvas
 * (y donde cambia el peralte), cada ~3 m.
 */
function puntosVuelta() {
  const lista: number[] = [0];
  const d0 = direccionEn(0);
  let ultimo = 0;
  let dir = d0.clone();
  let alz = alzado(0, MEDIA_PISTA);
  const d = new THREE.Vector3();
  for (let s = 1; s < L; s += 1) {
    direccionEn(s, d);
    const a = alzado(s, MEDIA_PISTA);
    if (d.angleTo(dir) > 0.035 || Math.abs(a - alz) > 0.06 || s - ultimo >= 25) {
      lista.push(s);
      ultimo = s;
      dir = d.clone();
      alz = a;
    }
  }
  lista.push(L);
  return lista;
}

/**
 * Superficie a lo largo de la vuelta con una sección dada (polilínea de [lateral, altura] sobre
 * la pista), con aristas vivas entre tramos de la sección. Atributos: aSL = (s, lateral) para
 * pintar en el sombreador, color por tramo y uv = (s, distancia a lo largo de la sección).
 */
function superficie(seccion: [number, number][], colores: THREE.Color[] | null, puntos: number[]) {
  const pos: number[] = [];
  const col: number[] = [];
  const sl: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  let largo = 0;
  for (let t = 0; t < seccion.length - 1; t++) {
    const [la, ha] = seccion[t];
    const [lb, hb] = seccion[t + 1];
    const tramo = Math.hypot(lb - la, hb - ha);
    const c = colores?.[t] ?? new THREE.Color(1, 1, 1);
    const base = pos.length / 3;
    for (const s of puntos) {
      for (const [l, h, v] of [[la, ha, largo], [lb, hb, largo + tramo]]) {
        puntoEn(s, l, p);
        pos.push(p.x, p.y + h, p.z);
        col.push(c.r, c.g, c.b);
        sl.push(s, l);
        uv.push(s, v);
      }
    }
    for (let i = 0; i < puntos.length - 1; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    largo += tramo;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aSL', new THREE.Float32BufferAttribute(sl, 2));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Añade al sombreador del material el atributo aSL (s, lateral) como vSL. */
function conSL(m: THREE.MeshStandardMaterial, clave: string, fragmento: string, cabecera = '') {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSL; varying vec2 vSL;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSL = aSL;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSL;\n' + cabecera)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fragmento);
  };
  m.customProgramCacheKey = () => clave;
}

const RUIDO = /* glsl */ `
float hashV(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruidoV(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hashV(i), hashV(i + vec2(1, 0)), f.x), mix(hashV(i + vec2(0, 1)), hashV(i + vec2(1, 1)), f.x), f.y);
}`;

/** Pista (hormigón con líneas), franja azul y zona de seguridad de dentro. */
function crearPista(grupo: THREE.Group, puntos: number[]) {
  const g = superficie([[-7.2, 0], [-5.4, 0], [-MEDIA_PISTA, 0], [MEDIA_PISTA, 0]], null, puntos);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  conSL(
    m,
    'pista-velodromo',
    /* glsl */ `{
  float s = vSL.x, l = vSL.y;
  float aa = fwidth(l) * 0.8 + 0.004;
  float aas = fwidth(s) * 0.8 + 0.004;
  vec3 hormigon = vec3(0.12, 0.13, 0.14) * (0.93 + 0.1 * ruidoV(vec2(s, l) * 3.0) + 0.05 * ruidoV(vec2(s, l) * 0.4));
  vec3 c = hormigon;
  // Líneas: negra de medida, roja de sprinters y azul de stayers
  c = mix(c, vec3(0.012), 1.0 - smoothstep(0.045 - aa, 0.045 + aa, abs(l + 3.7)));
  c = mix(c, vec3(0.55, 0.02, 0.02), 1.0 - smoothstep(0.03 - aa, 0.03 + aa, abs(l + 2.82)));
  c = mix(c, vec3(0.02, 0.12, 0.6), 1.0 - smoothstep(0.03 - aa, 0.03 + aa, abs(l + 0.52)));
  // Meta: banda blanca con línea negra en medio, a lo ancho; línea de 200 m y de persecución
  float sm = mod(s + 500.0, 1000.0) - 500.0;
  float meta = 1.0 - smoothstep(0.36 - aas, 0.36 + aas, abs(sm));
  c = mix(c, vec3(0.6), meta);
  c = mix(c, vec3(0.01), (1.0 - smoothstep(0.035 - aas, 0.035 + aas, abs(sm))));
  c = mix(c, vec3(0.6), 1.0 - smoothstep(0.03 - aas, 0.03 + aas, abs(s - 800.0)));
  c = mix(c, vec3(0.55, 0.02, 0.02), (1.0 - smoothstep(0.04 - aas, 0.04 + aas, abs(s - 500.0))) * step(-1.5, -abs(l - 2.5)));
  // Franja azul («côte d'azur») y zona de seguridad de hormigón claro
  c = mix(c, vec3(0.04, 0.17, 0.5) * (0.95 + 0.08 * ruidoV(vec2(s, l) * 5.0)), step(l, -MEDIA_PISTA));
  c = mix(c, vec3(0.16, 0.165, 0.17) * (0.9 + 0.12 * ruidoV(vec2(s, l) * 2.0)), step(l, -5.4));
  diffuseColor.rgb = c;
}`.replace(/MEDIA_PISTA/g, MEDIA_PISTA.toFixed(2)),
    RUIDO,
  );
  const malla = new THREE.Mesh(g, m);
  malla.receiveShadow = true;
  malla.name = 'pista';
  grupo.add(malla);
}

/** Césped de dentro del óvalo (con las pasadas del cortacésped). */
function crearCesped(grupo: THREE.Group, puntos: number[]) {
  const y = altitud(0);
  const pos: number[] = [0, y + 0.01, 0];
  const idx: number[] = [];
  const p = new THREE.Vector3();
  puntos.forEach((s, i) => {
    puntoEn(s, -7.2, p);
    pos.push(p.x, y + 0.01, p.z);
    if (i > 0) idx.push(0, i, i + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, side: THREE.DoubleSide });
  // Rectángulos (x0, z0, x1, z1) sin césped: las rampas de las salidas de dentro
  const zanjas = SALIDAS.filter((x) => x.dentro).map((x) => {
    const a = puntoEn(x.s - HUECO_T - 0.5, RAMPA.desde);
    const b = puntoEn(x.s + HUECO_T + 0.5, RAMPA.hasta - 6);
    return new THREE.Vector4(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z));
  });
  while (zanjas.length < 2) zanjas.push(new THREE.Vector4(1e6, 1e6, 1e6, 1e6));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uZanjas = { value: zanjas };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = position.xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vXZ;\nuniform vec4 uZanjas[2];\n' + RUIDO)
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
for (int i = 0; i < 2; i++)
  if (vXZ.x > uZanjas[i].x && vXZ.x < uZanjas[i].z && vXZ.y > uZanjas[i].y && vXZ.y < uZanjas[i].w) discard;
{
  float franja = step(0.5, fract(vXZ.x / 9.0));
  vec3 c = mix(vec3(0.1, 0.22, 0.045), vec3(0.13, 0.28, 0.06), franja);
  c *= 0.88 + 0.2 * ruidoV(vXZ * 0.9) + 0.08 * ruidoV(vXZ * 7.0);
  diffuseColor.rgb = c;
}`,
      );
  };
  m.customProgramCacheKey = () => 'cesped-velodromo';
  const malla = new THREE.Mesh(g, m);
  malla.receiveShadow = true;
  malla.name = 'cesped';
  grupo.add(malla);
}

function lienzo(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}

/**
 * Publicidad de la valla: una tira (6 m por panel) que se repite toda la vuelta (RideCrew, Tetuán, Beluga,
 * el nombre del velódromo y los anunciantes de anuncios.ts).
 */
function texturaValla() {
  const paneles = 4 + ANUNCIOS.length;
  const { c, g } = lienzo(512 * paneles, 128);
  const panel = (i: number, fondo: string, dibujar: (x: number) => void) => {
    g.fillStyle = fondo;
    g.fillRect(i * 512, 0, 512, 128);
    dibujar(i * 512);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(i * 512, 0, 3, 128);
  };
  panel(0, '#b9cdb4', (x) => {
    logoRideCrew(g, x + 92, 64, 40, '#26304a');
    g.fillStyle = '#26304a';
    g.font = LETRA(54);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    g.fillText('RIDECREW', x + 150, 68, 340);
  });
  for (const [i, n] of [[1, 'tetuan'], [2, 'beluga']] as const)
    panel(i, '#ffffff', (x) => {
      const img = n === 'tetuan' ? logoReforzado(n, 300, '#1b1b1b', 2) : logoCargado(n);
      if (img) {
        const k = Math.min(440 / img.width, 112 / img.height);
        g.drawImage(img, x + 256 - (img.width * k) / 2, 64 - (img.height * k) / 2, img.width * k, img.height * k);
      }
    });
  panel(3, AZUL, (x) => {
    g.fillStyle = '#ffffff';
    g.font = LETRA(40);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText('VELÓDROMO JUAN SIN CABRA', x + 256, 66, 480);
  });
  ANUNCIOS.forEach((a, i) => panel(4 + i, a.fondo, (x) => dibujarAnuncio(g, a, x, 0, 512, 128)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  // (al revés en horizontal: desde la pista, la vuelta avanza hacia la izquierda)
  t.repeat.set(-1 / (6 * paneles), 1 / 1.15);
  return t;
}

/** Valla azul con publicidad y remate blanco. */
function crearValla(grupo: THREE.Group, puntos: number[]) {
  const tramos = tramosVuelta().filter((t) => !t.salida);
  const juntar = (seccion: [number, number][]) => mergeGeometries(tramos.map((t) => superficie(seccion, null, entre(puntos, t.a, t.b))));
  const valla = new THREE.Mesh(juntar([[VALLA, 0], [VALLA, 1.15]]), new THREE.MeshStandardMaterial({ map: texturaValla(), roughness: 0.6 }));
  const remate = new THREE.Mesh(juntar([[VALLA, 1.15], [VALLA + 0.25, 1.2]]), new THREE.MeshStandardMaterial({ color: 0xf2f4f7, roughness: 0.5 }));
  for (const m of [valla, remate]) {
    m.castShadow = m.receiveShadow = true;
    grupo.add(m);
  }
}

/**
 * Gradas escalonadas: muro de delante, pasillo y 20 filas (suelo + banco), con el muro de atrás.
 * Solo las caras que se ven desde la pista (ni la espalda de las gradas ni lo de debajo).
 */
function crearGradas(grupo: THREE.Group, puntos: number[]) {
  const seccion: [number, number][] = [[FRENTE, 0], [FRENTE, PASILLO], [PRIMERA, PASILLO]];
  const colores: THREE.Color[] = [];
  const hormigon = new THREE.Color(0x8c939b);
  const pasillo = new THREE.Color(0x9da3aa);
  const asientos = [new THREE.Color(AZUL), new THREE.Color(0x22b5d6), new THREE.Color(AZUL), new THREE.Color(0x3b82f6)];
  colores.push(hormigon, pasillo);
  let alto = PASILLO;
  for (let k = 0; k < FILAS; k++) {
    const l0 = PRIMERA + k * FONDO_FILA;
    const h = suelo(k);
    const asiento = asientos[Math.floor(k / 5) % asientos.length];
    seccion.push([l0, h]); // escalón
    colores.push(hormigon);
    seccion.push([l0 + 0.55, h]); // suelo de la fila
    colores.push(pasillo);
    seccion.push([l0 + 0.55, h + BANCO]); // frente del banco
    colores.push(asiento);
    seccion.push([l0 + FONDO_FILA, h + BANCO]); // asiento
    colores.push(asiento);
    alto = h + BANCO;
  }
  seccion.push([ATRAS, alto + 1.1]); // muro de atrás (barandilla)
  colores.push(hormigon);
  seccion.push([ATRAS + 0.3, alto + 1.1]);
  colores.push(hormigon);
  // Sobre la boca de un túnel: lo de debajo de ALTO_T se quita y el frente baja solo hasta el techo
  const j = seccion.findIndex(([, h]) => h >= ALTO_T + 0.3);
  const seccionT: [number, number][] = [[FRENTE, ALTO_T], [FRENTE, seccion[j][1]], ...seccion.slice(j)];
  const coloresT = [hormigon, pasillo, ...colores.slice(j)];
  const g = mergeGeometries(
    tramosVuelta().map((t) => (t.salida ? superficie(seccionT, coloresT, entre(puntos, t.a, t.b)) : superficie(seccion, colores, entre(puntos, t.a, t.b)))),
  );
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  // Separación entre asientos (cada 0,55 m) en los bancos de color
  conSL(
    m,
    'gradas-velodromo',
    /* glsl */ `{
  float esAsiento = step(0.15, vColor.b - vColor.r);
  float hueco = smoothstep(0.0, 0.04, fract(vSL.x / 0.55)) * (1.0 - smoothstep(0.47, 0.5, fract(vSL.x / 0.55)));
  diffuseColor.rgb *= mix(1.0, mix(0.35, 1.0, hueco), esAsiento);
  diffuseColor.rgb *= 0.92 + 0.12 * ruidoV(vSL * vec2(1.3, 4.0));
}`,
    RUIDO,
  );
  const malla = new THREE.Mesh(g, m);
  malla.castShadow = malla.receiveShadow = true;
  malla.name = 'gradas';
  grupo.add(malla);
}

/** Torres de focos por fuera de las gradas (se ven por encima). */
function crearFocos(grupo: THREE.Group) {
  const { c, g } = lienzo(128, 64);
  g.fillStyle = '#3a3f46';
  g.fillRect(0, 0, 128, 64);
  for (let x = 0; x < 6; x++)
    for (let y = 0; y < 3; y++) {
      g.fillStyle = '#fffbea';
      g.beginPath();
      g.arc(12 + x * 21, 12 + y * 20, 8, 0, Math.PI * 2);
      g.fill();
    }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const matTorre = new THREE.MeshStandardMaterial({ color: 0x8a9099, roughness: 0.5, metalness: 0.6 });
  const matFoco = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.9 });
  const p = new THREE.Vector3();
  const y = altitud(0);
  for (let k = 0; k < 6; k++) {
    const s = (k / 6) * L + 80;
    puntoEn(s, ATRAS + 7, p);
    const torre = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 30, 8, 1, true), matTorre);
    torre.position.set(p.x, y + 8 + 15, p.z);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 0.6), [matTorre, matTorre, matTorre, matTorre, matFoco, matTorre]);
    panel.position.set(p.x, y + 39, p.z);
    panel.lookAt(new THREE.Vector3(0, y, 0));
    grupo.add(torre, panel);
  }
}

/** El nombre del velódromo en lo alto de las gradas de las dos rectas. */
function crearNombre(grupo: THREE.Group) {
  const { c, g } = lienzo(2048, 256);
  g.fillStyle = '#0b1220';
  g.fillRect(0, 0, 2048, 256);
  g.fillStyle = '#22d3ee';
  g.font = LETRA(150);
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(CIRCUITO.nombre.toUpperCase(), 1024, 136, 1960);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: tex, emissive: 0x22d3ee, emissiveIntensity: 0.12, roughness: 0.5 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x5d636b, roughness: 0.5, metalness: 0.6 });
  const p = new THREE.Vector3();
  for (const s of [0, L / 2]) {
    puntoEn(s, ATRAS + 0.2, p);
    const d = direccionEn(s);
    const giro = Math.atan2(d.z, -d.x);
    const cartel = new THREE.Mesh(new THREE.PlaneGeometry(44, 5.5), m);
    cartel.position.set(p.x, p.y + ALTO_GRADAS + 1.1 + 3.6, p.z);
    cartel.rotation.y = giro;
    grupo.add(cartel);
    for (const lado of [-18, 18]) {
      puntoEn(s + lado, ATRAS + 0.25, p);
      const poste = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2, 0.25), metal);
      poste.position.set(p.x, p.y + ALTO_GRADAS + 1.1 + 0.6, p.z);
      grupo.add(poste);
    }
  }
}

// ---------------------------------------------------------------------------
// Público de las gradas: de cerca, figura con cara (~200 triángulos); de lejos, figura muy
// sencilla (~50). Cada persona está solo en una de las dos (lo decide la tarjeta gráfica con la
// distancia a la cámara), así que nunca se dibuja dos veces.
// ---------------------------------------------------------------------------
let gentio: Gentio | null = null;

function crearGente(grupo: THREE.Group) {
  const rnd = aleatorio(808);
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  const gente: Persona[] = [];
  // Sitios: cada 0,55 m (un asiento) en cada fila; más lleno en la recta de meta
  for (let k = 0; k < FILAS; k++) {
    const lat = PRIMERA + k * FONDO_FILA + 0.8;
    const yFila = suelo(k) + BANCO - 0.82;
    for (let s = 0.3; s < L; s += 0.55) {
      const sm = ((s + L / 2) % L) - L / 2; // -500..500, 0 = meta
      const lleno = 0.15 + 0.2 * Math.max(0, 1 - Math.abs(sm) / 110) - 0.04 * (k / FILAS);
      if (rnd() > lleno * AJUSTES.publico) continue;
      if (enSalida(s, 0.4) && suelo(k) < ALTO_T + 0.3) continue; // ahí está el túnel
      const ss = s + (rnd() - 0.5) * 0.08;
      puntoEn(ss, lat, p);
      direccionEn(ss, d);
      p.y += yFila;
      // Miran hacia la pista (a la izquierda de la marcha), algo girados al azar
      const mira = new THREE.Vector3(d.z, 0, -d.x).applyAxisAngle(new THREE.Vector3(0, 1, 0), (rnd() - 0.5) * 0.5);
      const m = matrizPersona(p, mira, 0.92 + rnd() * 0.14);
      gente.push({ m, x: p.x, y: p.y, z: p.z, datos: [Math.floor(rnd() * 12), Math.floor(rnd() * 5), Math.floor(rnd() * 5), rnd()] });
    }
  }
  // Lejos: en 10 trozos alrededor del óvalo (solo se dibujan los que caen delante de la cámara)
  const TROZOS = 10;
  const trozos: Persona[][] = Array.from({ length: TROZOS }, () => []);
  for (const q of gente) {
    const a = Math.atan2(q.z - tr.centroZ, q.x - tr.centroX);
    trozos[Math.floor(((a / (Math.PI * 2) + 1) % 1) * TROZOS) % TROZOS].push(q);
  }
  gentio = new Gentio(gente, trozos, { sentado: true });
  grupo.add(...gentio.lejos, gentio.cerca);
  console.log('Velódromo:', gente.length, 'personas en las gradas');
}

/** Rellena el público de cerca (con cara) según dónde está la cámara. */
export function actualizarVelodromo(camara: THREE.Vector3) {
  gentio?.actualizar(camara);
}

/**
 * Las salidas: por fuera, túnel bajo las gradas (suelo, paredes, techo con luces y el fondo oscuro)
 * con el destino rotulado encima de la boca; por dentro, carretera por el césped y rampa que baja a
 * un paso subterráneo. Solo lo que se ve desde la pista: el túnel acaba en un fondo oscuro.
 */
function crearSalidas(grupo: THREE.Group) {
  const hormigon = new THREE.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.95 });
  const oscuro = new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 1 });
  const asfalto = new THREE.MeshStandardMaterial({ color: 0x3a3e44, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const luz = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.3 });
  for (const x of SALIDAS) {
    const p = puntoEn(x.s, 0);
    const f = direccionEn(x.s);
    const r = new THREE.Vector3(-f.z, 0, f.x);
    // Coordenadas locales: x = lateral (hacia fuera), y = arriba, z = hacia atrás en la pista
    const base = new THREE.Matrix4().makeBasis(r, new THREE.Vector3(0, 1, 0), f.clone().negate()).setPosition(p);
    const piezas = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const pon = (g: THREE.BufferGeometry, m: THREE.Material) => {
      if (!piezas.has(m)) piezas.set(m, []);
      piezas.get(m)!.push(g.applyMatrix4(base));
    };
    const caja = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: THREE.Material) =>
      // (valor absoluto: con un tamaño negativo la caja saldría del revés)
      pon(new THREE.BoxGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m);
    const H = HUECO_T;
    if (x.fuera) {
      // Túnel bajo las gradas
      caja(MEDIA_PISTA, FONDO_T, -0.2, 0.02, -H + 1.2, H - 1.2, asfalto);
      caja(MEDIA_PISTA, FONDO_T, -0.2, 0.01, -H, H, hormigon);
      for (const lado of [-1, 1]) caja(VALLA, FONDO_T, 0, ALTO_T + 0.05, lado * (H - 0.12), lado * (H + 0.35), hormigon);
      caja(FRENTE, FONDO_T, ALTO_T, ALTO_T + 0.3, -H - 0.4, H + 0.4, hormigon);
      caja(FONDO_T, FONDO_T + 0.3, 0, ALTO_T, -H, H, oscuro);
      for (let l = FRENTE + 3; l < FONDO_T - 1; l += 5) caja(l, l + 1.4, ALTO_T - 0.06, ALTO_T, -0.25, 0.25, luz);
      // Rótulo del destino sobre la boca (en el frente de la grada)
      const { c, g } = lienzo(1024, 128);
      g.fillStyle = '#0b1220';
      g.fillRect(0, 0, 1024, 128);
      g.fillStyle = '#22d3ee';
      g.font = LETRA(70);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`SALIDA · ${x.fuera.toUpperCase()}`, 512, 68, 980);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const rotulo = new THREE.Mesh(
        new THREE.PlaneGeometry(2 * H + 0.6, (2 * H + 0.6) / 8),
        new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25, roughness: 0.5 }),
      );
      // De cara a la pista (hacia -x local)
      rotulo.geometry.rotateY(-Math.PI / 2).translate(FRENTE - 0.03, ALTO_T + 0.7, 0).applyMatrix4(base);
      grupo.add(rotulo);
    }
    if (x.dentro) {
      // Carretera por la zona de seguridad y el césped, y rampa que baja al paso subterráneo
      const { desde, hasta, baja } = RAMPA;
      caja(desde, -MEDIA_PISTA, -0.2, 0.025, -H + 1.2, H - 1.2, asfalto);
      const largo = desde - hasta;
      const pend = Math.atan2(baja, largo);
      const rampa = new THREE.BoxGeometry(Math.hypot(largo, baja), 0.3, 2 * H - 2.4).rotateZ(pend);
      pon(rampa.translate((desde + hasta) / 2, -baja / 2 - 0.13, 0), asfalto);
      // Muros de los lados (de la altura del césped hasta el fondo de la rampa) y el paso
      for (const lado of [-1, 1]) {
        const muro = new THREE.BoxGeometry(largo + 6, baja + 0.6, 0.35).translate((desde + hasta) / 2 - 3, -baja / 2 + 0.3, lado * (H - 1.0));
        pon(muro, hormigon);
      }
      caja(hasta - 6, hasta - 5.6, -baja, 0.6, -H + 0.8, H - 0.8, hormigon); // frente del paso (con dintel)
      caja(hasta - 5.6, hasta - 5.5, -baja, -baja + ALTO_T - 0.2, -H + 1.4, H - 1.4, oscuro); // boca
      caja(hasta - 6.2, hasta, -baja - 0.2, -baja, -H + 0.8, H - 0.8, asfalto);
      // Cartel en dos postes antes de la rampa
      const { c, g } = lienzo(1024, 160);
      g.fillStyle = '#1d4f91';
      g.fillRect(0, 0, 1024, 160);
      g.strokeStyle = '#ffffff';
      g.lineWidth = 10;
      g.strokeRect(12, 12, 1000, 136);
      g.fillStyle = '#ffffff';
      g.font = LETRA(72);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`↓ ${x.dentro}`, 512, 84, 960);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      const placa = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.81), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, side: THREE.DoubleSide }));
      placa.geometry.rotateY(Math.PI / 2).translate(desde - 1, 2.8, 0).applyMatrix4(base);
      grupo.add(placa);
      for (const lado of [-1, 1]) caja(desde - 1.05, desde - 0.95, 0, 2.4, lado * 2.2 - 0.05, lado * 2.2 + 0.05, hormigon);
    }
    for (const [m, geos] of piezas) {
      const malla = new THREE.Mesh(mergeGeometries(geos), m);
      malla.castShadow = m !== asfalto && m !== luz;
      malla.receiveShadow = true;
      grupo.add(malla);
    }
  }
}

/** Monta el velódromo entero. */
export async function crearVelodromo(escena: THREE.Object3D) {
  if (!ovalo) return;
  L = LONGITUD;
  SALIDAS = calSalidas();
  await cargarLogos();
  const grupo = new THREE.Group();
  grupo.name = 'velodromo';
  const puntos = puntosVuelta();
  crearPista(grupo, puntos);
  crearCesped(grupo, puntos);
  crearValla(grupo, puntos);
  crearGradas(grupo, puntos);
  crearFocos(grupo);
  crearNombre(grupo);
  crearSalidas(grupo);
  crearGente(grupo);
  escena.add(grupo);
}
