/**
 * Público: figuras sencillas hechas por código, todas de una vez con instancias. Cada persona
 * lleva su ropa, su piel, su pelo, su cara (ojos, cejas, nariz, boca que grita, a veces gafas de
 * sol, barba, gorra o melena) y su forma de animar (aplaudir, saludar con un brazo, con los dos,
 * botar…), todo en la tarjeta gráfica: el procesador del iPad no hace nada por ellas en cada imagen.
 * La cara es un dibujo (`texturaCaras`), no triángulos: solo la nariz, la gorra y la melena son
 * piezas, y la gorra y la melena se pliegan a nada en quien no las lleva.
 *  - De pie, junto a la carretera (`crearPublico`, en grupos de ~60 m).
 *  - Sentadas, en las gradas del velódromo (`figura({ sentado })`, ver velodromo.ts), con una
 *    versión muy sencilla para las lejanas.
 */
import * as THREE from 'three';
import { aleatorio, puntoEn, direccionEn } from './mundo';
import { alturaFranja } from './suelo';
import { U } from './sombreado';
import { AJUSTES } from './ajustes';

export interface ZonaPublico {
  desde: number;
  hasta: number;
  /** Lateral (m al centro), mínimo y máximo, a los dos lados. */
  lat: [number, number];
  /** Metros de carretera por persona (en cada lado) donde hay más gente. */
  cada: number;
  /** Más gente hacia el final de la zona (lo alto del puerto). */
  crece: boolean;
  /** Hueco sin gente alrededor de s = 0 (el arco de salida). */
  hueco?: number;
}

/** Partes del cuerpo (atributo aParte). */
const PIEL = 0, CAMISETA = 1, PANTALON = 2, PELO = 3, CALZADO = 4, CARA = 5, GORRA = 6, MELENA = 7, NARIZ = 8;
/** Centro de la cabeza (la cara se pinta respecto a él; la figura mira hacia +z). */
const CABEZA = new THREE.Vector3(0, 1.64, 0.01);
/** Las cabezas van algo grandes (como un muñeco): así la cara se distingue desde la carretera. */
const ESCALA_CABEZA = 1.22;
const cabezon = (g: THREE.BufferGeometry) => g.translate(0, -1.56, 0).scale(ESCALA_CABEZA, ESCALA_CABEZA, ESCALA_CABEZA).translate(0, 1.56, 0);
const CABEZA_Y = 1.56 + 0.08 * ESCALA_CABEZA;
const CABEZA_R = 0.105 * ESCALA_CABEZA;

/**
 * Figura de una persona (1,75 m, mirando hacia +z). `sentado`: piernas dobladas (la cadera en
 * y = 0,82, igual que de pie, así los brazos y la cabeza no cambian). `sencilla`: para muy lejos
 * (gradas del fondo): tronco, cabeza y brazos, ~50 triángulos.
 */
export function figura(op: { sentado?: boolean; sencilla?: boolean } = {}) {
  const partes: { g: THREE.BufferGeometry; parte: number; brazo: number }[] = [];
  const caja = (w: number, h: number, d: number, x: number, y: number, z: number, parte: number, brazo = 0) =>
    partes.push({ g: new THREE.BoxGeometry(w, h, d).translate(x, y, z), parte, brazo });
  if (op.sencilla) {
    caja(0.34, 0.62, 0.22, 0, 1.15, 0, CAMISETA);
    if (op.sentado) caja(0.3, 0.14, 0.42, 0, 0.82, 0.18, PANTALON);
    else caja(0.28, 0.86, 0.16, 0, 0.43, 0, PANTALON);
    partes.push({ g: new THREE.OctahedronGeometry(0.12, 0).scale(0.9, 1.05, 0.95).translate(0, 1.62, 0.01), parte: NARIZ, brazo: 0 });
    caja(0.2, 0.07, 0.21, 0, 1.73, -0.01, PELO);
    for (const lado of [-1, 1]) caja(0.085, 0.62, 0.09, lado * 0.24, 1.12, 0, CAMISETA, lado);
    return juntar(partes);
  }
  // Piernas y zapatillas
  for (const x of [-0.09, 0.09]) {
    if (op.sentado) {
      caja(0.14, 0.14, 0.46, x, 0.82, 0.2, PANTALON); // muslo
      caja(0.12, 0.44, 0.13, x, 0.6, 0.4, PANTALON); // espinilla
      caja(0.12, 0.08, 0.24, x, 0.39, 0.46, CALZADO);
    } else {
      caja(0.13, 0.78, 0.15, x, 0.47, 0, PANTALON);
      caja(0.12, 0.08, 0.24, x, 0.04, 0.04, CALZADO);
    }
  }
  // Tronco (un poco más ancho de hombros) y cuello
  const tronco = new THREE.CylinderGeometry(0.19, 0.16, 0.6, 8, 1).scale(1, 1, 0.62).translate(0, 1.16, 0);
  partes.push({ g: tronco, parte: CAMISETA, brazo: 0 });
  partes.push({ g: new THREE.CylinderGeometry(0.05, 0.055, 0.1, 6, 1, true).translate(0, 1.5, 0), parte: PIEL, brazo: 0 });
  // Cabeza (con la cara pintada) y nariz
  partes.push({ g: new THREE.IcosahedronGeometry(0.105, 1).scale(0.92, 1.08, 1).translate(CABEZA.x, CABEZA.y, CABEZA.z), parte: CARA, brazo: 0 });
  partes.push({
    g: new THREE.ConeGeometry(0.02, 0.045, 4, 1, true).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).translate(0, 1.622, 0.122),
    parte: NARIZ, brazo: 0,
  });
  // Pelo: casquete de arriba (deja ver la frente) y, por detrás y a los lados, hasta la nuca
  partes.push({ g: new THREE.SphereGeometry(0.113, 8, 2, 0, Math.PI * 2, 0, Math.PI * 0.34).translate(0, 1.655, -0.012), parte: PELO, brazo: 0 });
  partes.push({
    g: new THREE.SphereGeometry(0.113, 7, 2, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, Math.PI * 0.34, Math.PI * 0.3).translate(0, 1.655, -0.012),
    parte: PELO, brazo: 0,
  });
  // Melena (solo en quien la lleva) y gorra con visera (ídem)
  caja(0.2, 0.22, 0.07, 0, 1.56, -0.08, MELENA);
  partes.push({ g: new THREE.SphereGeometry(0.119, 8, 2, 0, Math.PI * 2, 0, Math.PI * 0.4).translate(0, 1.657, -0.005), parte: GORRA, brazo: 0 });
  partes.push({ g: new THREE.BoxGeometry(0.16, 0.012, 0.1).rotateX(-0.12).translate(0, 1.69, 0.115), parte: GORRA, brazo: 0 });
  // Brazos: manga corta y brazo (cuelgan del hombro, en x = ±0,24, y = 1,42)
  for (const lado of [-1, 1]) {
    caja(0.095, 0.24, 0.1, lado * 0.24, 1.3, 0, CAMISETA, lado);
    caja(0.075, 0.4, 0.08, lado * 0.24, 0.98, 0, PIEL, lado);
  }
  return juntar(partes);
}

/** Junta las piezas en una geometría con los atributos de parte y brazo. */
function juntar(partes: { g: THREE.BufferGeometry; parte: number; brazo: number }[]) {
  const pos: number[] = [];
  const nor: number[] = [];
  const parte: number[] = [];
  const brazo: number[] = [];
  const idx: number[] = [];
  for (const p of partes) {
    if (p.parte === PELO || p.parte >= CARA) cabezon(p.g);
    const g = p.g.index ? p.g : p.g.setIndex([...Array(p.g.getAttribute('position').count).keys()]);
    const base = pos.length / 3;
    const P = g.getAttribute('position');
    const N = g.getAttribute('normal');
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
      nor.push(N.getX(i), N.getY(i), N.getZ(i));
      parte.push(p.parte);
      brazo.push(p.brazo);
    }
    for (const i of g.index!.array) idx.push(base + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aParte', new THREE.Float32BufferAttribute(parte, 1));
  g.setAttribute('aBrazo', new THREE.Float32BufferAttribute(brazo, 1));
  g.setIndex(idx);
  return g;
}

let atlasCaras: THREE.CanvasTexture | null = null;
/**
 * Atlas de caras, dibujado aquí (transparente: la piel la pone cada persona). 8 caras en 4 columnas;
 * por cada una, la fila de arriba con la boca cerrada y la de abajo gritando. Con «mipmaps», de lejos
 * se va emborronando poco a poco en vez de desaparecer.
 */
function texturaCaras() {
  if (atlasCaras) return atlasCaras;
  const N = 256;
  const c = document.createElement('canvas');
  c.width = c.height = N * 4;
  const g = c.getContext('2d')!;
  const elipse = (x: number, y: number, rx: number, ry: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  const linea = (color: string, ancho: number, ...p: number[]) => {
    g.strokeStyle = color;
    g.lineWidth = ancho;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(p[0], p[1]);
    if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]);
    else g.lineTo(p[2], p[3]);
    g.stroke();
  };
  const IRIS = ['#3a2413', '#2d4a66', '#2f4a22', '#24160c', '#3a2413', '#24160c', '#2d4a66', '#3a2413'];
  for (let n = 0; n < 8; n++)
    for (let abierta = 0; abierta < 2; abierta++) {
      g.save();
      g.translate((n % 4) * N, (Math.floor(n / 4) * 2 + abierta) * N);
      g.beginPath();
      g.rect(0, 0, N, N);
      g.clip();
      const pelo = ['#2a1a10', '#6b4420', '#1a120c', '#8a5a22', '#1d140e', '#4a3018', '#2a1a10', '#777067'][n];
      // Mofletes
      for (const x of [66, 190]) elipse(x, 150, 24, 17, 'rgba(225,80,70,0.30)');
      // Barba (4 a 7: cerrada, perilla, bigote, barba cana)
      if (n === 4 || n === 7) {
        g.fillStyle = pelo;
        g.beginPath();
        g.moveTo(32, 128);
        g.quadraticCurveTo(48, 240, 128, 250);
        g.quadraticCurveTo(208, 240, 224, 128);
        g.quadraticCurveTo(196, 168, 128, 160);
        g.quadraticCurveTo(60, 168, 32, 128);
        g.fill();
      } else if (n === 5) elipse(128, 218, 34, 26, pelo);
      else if (n === 6) linea(pelo, 15, 90, 168, 128, 150, 166, 168);
      // Ojos
      if (n === 2 || n === 6) {
        // Gafas de sol
        g.fillStyle = n === 2 ? '#101216' : '#12324a';
        for (const x of [40, 138]) g.beginPath(), g.roundRect?.(x, 84, 78, 46, 18), g.fill();
        linea('#101216', 9, 112, 98, 146, 98);
        linea('rgba(255,255,255,0.7)', 6, 54, 96, 76, 94);
        linea('rgba(255,255,255,0.7)', 6, 152, 96, 174, 94);
      } else
        for (const x of [82, 174]) {
          elipse(x, 106, 25, 21, '#f6f2ec');
          elipse(x, 108, 14, 15, IRIS[n]);
          elipse(x, 108, 7, 8, '#0a0705');
          elipse(x + 5, 102, 4, 4, '#ffffff');
          linea('#1a0f08', 7, x - 26, 100, x, 80, x + 26, 100); // párpado
          if (n === 1 || n === 3) linea('#1a0f08', 6, x + (x < 128 ? -24 : 24), 98, x + (x < 128 ? -36 : 36), 88); // pestañas
        }
      // Cejas
      const alza = abierta ? -8 : 0;
      linea(pelo, 11, 54, 70 + alza, 80, 56 + alza, 108, 68 + alza);
      linea(pelo, 11, 148, 68 + alza, 176, 56 + alza, 202, 70 + alza);
      // Boca
      if (abierta) {
        elipse(128, 190, 34, 28, '#4a0d10');
        g.fillStyle = '#ffffff';
        g.fillRect(102, 168, 52, 11);
        elipse(128, 206, 20, 10, '#c8464a');
      } else {
        linea(n === 1 || n === 3 ? '#b8323c' : '#6d2420', n === 1 || n === 3 ? 13 : 10, 88, 180, 128, 206, 168, 180);
      }
      // Pintura de animar en un par de ellos
      if (n === 0) for (const [x, col] of [[46, '#d4202c'], [56, '#f2c80f'], [66, '#d4202c']] as const) linea(col, 9, x, 138, x + 8, 172);
      g.restore();
    }
  atlasCaras = new THREE.CanvasTexture(c);
  atlasCaras.colorSpace = THREE.SRGBColorSpace;
  atlasCaras.anisotropy = 4;
  return atlasCaras;
}

/**
 * Material: elige el color de cada parte de unas paletas según la persona (aPersona: camiseta,
 * pantalón, piel+pelo, azar), mueve los brazos y pinta la cara.
 *  - `sentado`: gradas del velódromo; de vez en cuando pasa la ola (se levantan con los brazos
 *    arriba al pasar).
 *  - `radio` + `cerca`: las figuras con detalle solo se ven a menos de `radio` m de la cámara y las
 *    sencillas solo a más (así nunca se dibuja la misma persona dos veces).
 */
export function materialPublico(op: { sentado?: boolean; tranquilo?: boolean; radio?: number; cerca?: boolean } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  const defs =
    (op.sentado ? '#define SENTADO\n' : '') +
    (op.tranquilo ? '#define TRANQUILO\n' : '') +
    (op.radio ? `#define RADIO ${op.radio.toFixed(1)}\n${op.cerca ? '#define CERCA\n' : ''}` : '');
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTiempo = U.uTiempo;
    sh.uniforms.uCamara = U.uCamara;
    sh.uniforms.tCaras = { value: texturaCaras() };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
${defs}
uniform float uTiempo; uniform vec3 uCamara;
attribute float aParte; attribute float aBrazo; attribute vec4 aPersona;
varying vec3 vColorPersona;
varying vec3 vCara; varying float vEsCara; varying vec4 vRasgos; varying vec3 vColorPelo;
const vec3 CAMISETAS[12] = vec3[12](
  vec3(0.5,0.02,0.02), vec3(0.65,0.5,0.02), vec3(0.02,0.12,0.4), vec3(0.6,0.6,0.58), vec3(0.03,0.2,0.05),
  vec3(0.6,0.15,0.02), vec3(0.015,0.015,0.015), vec3(0.25,0.42,0.55), vec3(0.55,0.17,0.28), vec3(0.14,0.3,0.22),
  vec3(0.35,0.015,0.13), vec3(0.62,0.55,0.4));
const vec3 PANTALONES[5] = vec3[5](vec3(0.03,0.05,0.12), vec3(0.02,0.02,0.02), vec3(0.25,0.22,0.15), vec3(0.08,0.12,0.25), vec3(0.3,0.3,0.28));
const vec3 PIELES[5] = vec3[5](vec3(0.5,0.29,0.19), vec3(0.4,0.22,0.13), vec3(0.24,0.12,0.065), vec3(0.11,0.055,0.03), vec3(0.58,0.36,0.26));
const vec3 PELOS[5] = vec3[5](vec3(0.03,0.02,0.015), vec3(0.15,0.08,0.03), vec3(0.45,0.3,0.12), vec3(0.5,0.5,0.5), vec3(0.6,0.15,0.05));`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
{
  int pa = int(aParte + 0.5);
  float fase = aPersona.w * 6.2831;
  int tipo = int(fract(aPersona.w * 7.31) * 4.0); // 0 aplaude, 1 un brazo, 2 dos brazos, 3 bota
  // Rasgos de cada persona, sacados de su número al azar
  bool gorra = fract(aPersona.w * 13.7) < 0.3;
  bool melena = fract(aPersona.w * 41.9) < 0.3;
  vec3 pelo = PELOS[int(aPersona.z * 3.7) % 5];
  vec3 c = pa == 0 || pa == 5 || pa == 8 ? PIELES[int(aPersona.z) % 5] : pa == 1 ? CAMISETAS[int(aPersona.x) % 12]
         : pa == 2 ? PANTALONES[int(aPersona.y) % 5] : pa == 3 || pa == 7 ? pelo
         : pa == 6 ? CAMISETAS[int(fract(aPersona.w * 17.3) * 12.0)] : vec3(0.55);
  vColorPersona = c;
  vColorPelo = pelo;
  vEsCara = pa == 5 ? 1.0 : 0.0;
  vCara = (position - vec3(0.0, ${CABEZA_Y.toFixed(4)}, 0.0122)) / ${CABEZA_R.toFixed(4)};
  float t = uTiempo * 5.5 + fase;
  // Boca: los que saludan o botan gritan (se abre y se cierra); los que aplauden, sonríen
  float grita = tipo == 0 ? 0.15 : 0.35 + 0.65 * max(0.0, sin(t * 0.45));
#ifdef TRANQUILO
  grita = 0.08 + 0.25 * max(0.0, sin(t * 0.9)) * step(0.5, fract(aPersona.w * 3.3)); // charlando
#endif
  // Cara: una de 8 (melena, siempre de las 4 sin barba) y boca cerrada o abierta
  float nCara = floor(fract(aPersona.w * 23.3) * (melena ? 4.0 : 8.0));
  vRasgos = vec4(nCara, step(0.45, grita), 0.0, 0.0);
  // Gorra y melena: plegadas a nada en quien no las lleva
  if ((pa == 6 && !gorra) || (pa == 7 && !melena)) transformed = vec3(0.0, ${CABEZA_Y.toFixed(4)}, 0.0);
#ifndef SIN_CABEZA
  // Te siguen con la mirada: la cabeza gira hacia la cámara (hasta ~65°) cuando estás cerca
  if (pa == 3 || pa >= 5) {
    mat3 R = mat3(instanceMatrix);
    vec3 hacia = transpose(R) * (uCamara - (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);
    float g = clamp(atan(hacia.x, hacia.z), -1.15, 1.15) * (1.0 - smoothstep(30.0, 45.0, length(hacia)));
    float cg = cos(g), sg = sin(g);
    transformed.xz = vec2(transformed.x * cg + transformed.z * sg, -transformed.x * sg + transformed.z * cg);
  }
#endif
  float ola = 0.0;
#if defined(SENTADO) && !defined(TRANQUILO)
  {
    // La ola: da la vuelta a las gradas en ~14 s; pasa durante un rato y descansa otro
    vec3 c0 = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float th = atan(c0.z, c0.x);
    ola = smoothstep(0.55, 1.0, sin(th - uTiempo * 0.45 + aPersona.w * 0.3)) * smoothstep(-0.2, 0.2, sin(uTiempo * 0.035));
    // Sentados, botan poco
    if (tipo == 3) tipo = 0;
  }
#endif
  if (aBrazo != 0.0) {
    // Ángulo del brazo hacia fuera (0 = colgando, 3 = arriba del todo)
    float ang;
    float adelante = 0.0;
#ifdef TRANQUILO
    // Clientes de una terraza: los antebrazos sobre la mesa; de vez en cuando uno gesticula
    tipo = 4;
    ang = 0.12; adelante = 1.1 + 0.25 * max(0.0, sin(t * 0.35)) * step(0.0, aBrazo);
#else
    if (tipo == 0) { ang = 0.35; adelante = 1.25 + 0.12 * sin(t * 1.6); }
    else if (tipo == 1) ang = aBrazo > 0.0 ? 2.55 + 0.35 * sin(t) : 0.15;
    else if (tipo == 2) ang = 2.45 + 0.3 * sin(t + aBrazo);
    else ang = 2.2 + 0.2 * sin(t * 1.3);
#endif
    ang = mix(ang, 2.95, ola);
    adelante *= 1.0 - ola;
    vec3 hombro = vec3(aBrazo * 0.24, 1.42, 0.0);
    vec3 p = transformed - hombro;
    // Hacia delante (aplaudir): giro alrededor del eje x; hacia fuera: alrededor del eje z
    float ca = cos(adelante), sa = sin(adelante);
    p = vec3(p.x, p.y * ca + p.z * sa, p.z * ca - p.y * sa); // (hacia +z, donde mira)
    float a = ang * aBrazo;
    float cb = cos(a), sb = sin(a);
    p = vec3(p.x * cb - p.y * sb, p.x * sb + p.y * cb, p.z);
    if (tipo == 0) p.x -= aBrazo * (0.12 + 0.06 * sin(t * 1.6)) * (1.0 - ola); // las manos se juntan
    transformed = hombro + p;
  }
  // Los que botan, botan; el resto se balancea un poco. En la ola, se levantan.
  if (tipo == 3) transformed.y += abs(sin(t * 0.8)) * 0.1;
  else transformed.x += sin(t * 0.3) * 0.02 * transformed.y;
  // En la ola se medio levantan: sube el cuerpo y las piernas se estiran (los pies, quietos)
  if (ola > 0.0) transformed.y += ola * 0.28 * (pa == 4 ? 0.0 : pa == 2 ? clamp((position.y - 0.38) / 0.44, 0.0, 1.0) : 1.0);
#ifdef RADIO
  {
    // Detalle de cerca / sencillas de lejos: cada persona se dibuja solo en una de las dos
    vec3 c1 = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float dc = distance(c1, uCamara);
#ifdef CERCA
    if (dc >= RADIO) transformed = vec3(0.0);
#else
    if (dc < RADIO) transformed = vec3(0.0);
#endif
  }
#endif
}`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tCaras;\nvarying vec3 vColorPersona;\nvarying vec3 vCara; varying float vEsCara; varying vec4 vRasgos; varying vec3 vColorPelo;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
diffuseColor.rgb *= vColorPersona;
if (vEsCara > 0.5 && vCara.z > 0.0) {
  // Cara dibujada (atlas de 4 x 4: 8 caras con la boca cerrada y abierta)
  vec2 uvC = clamp(vCara.xy * vec2(0.5, 0.46) + 0.5, 0.02, 0.98);
  float n = floor(vRasgos.x + 0.5);
  vec2 casilla = vec2(mod(n, 4.0), floor(n / 4.0) * 2.0 + floor(vRasgos.y + 0.5));
  vec4 cara = texture2D(tCaras, vec2((casilla.x + uvC.x) / 4.0, 1.0 - (casilla.y + 1.0 - uvC.y) / 4.0), -1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, cara.rgb, cara.a * smoothstep(0.0, 0.3, vCara.z));
}`,
      );
  };
  m.customProgramCacheKey = () => 'publico' + defs;
  return m;
}

/** Una persona del público: dónde está (matriz) y cómo es (camiseta, pantalón, piel, azar). */
export interface Persona {
  m: THREE.Matrix4;
  x: number;
  y: number;
  z: number;
  datos: [number, number, number, number];
}

/**
 * Un gentío (público de una carretera o de unas gradas) con dos niveles de detalle:
 *  - De lejos, la figura sencilla (~60 triángulos), en trozos para que solo se dibujen los que
 *    caen delante de la cámara.
 *  - De cerca (< RADIO m), la figura con cara (~360 triángulos), en una sola malla que se
 *    rellena con los de alrededor cuando la cámara se mueve 2 m.
 * Cada persona sale solo en una de las dos (lo decide la tarjeta con la distancia a la cámara).
 */
export class Gentio {
  static RADIO = 30;
  static MAX_CERCA = 1600;
  readonly lejos: THREE.InstancedMesh[] = [];
  readonly cerca: THREE.InstancedMesh;
  private ultima = new THREE.Vector3(1e9, 0, 0);

  constructor(
    private gente: Persona[],
    trozos: Persona[][],
    op: { sentado?: boolean; tranquilo?: boolean; sombraLejos?: boolean } = {},
  ) {
    const sencilla = figura({ sentado: op.sentado, sencilla: true });
    const matLejos = materialPublico({ sentado: op.sentado, tranquilo: op.tranquilo, radio: Gentio.RADIO });
    for (const lista of trozos) {
      if (!lista.length) continue;
      const g = sencilla.clone();
      g.setAttribute('aPersona', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((q) => q.datos)), 4));
      const im = new THREE.InstancedMesh(g, matLejos, lista.length);
      lista.forEach((q, i) => im.setMatrixAt(i, q.m));
      im.computeBoundingSphere();
      im.castShadow = !!op.sombraLejos;
      im.name = 'publico-lejos';
      this.lejos.push(im);
    }
    const g = figura({ sentado: op.sentado });
    g.setAttribute('aPersona', new THREE.InstancedBufferAttribute(new Float32Array(Gentio.MAX_CERCA * 4), 4));
    this.cerca = new THREE.InstancedMesh(g, materialPublico({ sentado: op.sentado, tranquilo: op.tranquilo, radio: Gentio.RADIO, cerca: true }), Gentio.MAX_CERCA);
    this.cerca.count = 0;
    this.cerca.frustumCulled = false;
    this.cerca.castShadow = true;
    this.cerca.receiveShadow = true;
    this.cerca.name = 'publico-cerca';
  }

  /** Rellena la malla de cerca cuando la cámara se ha movido más de 2 m. */
  actualizar(camara: THREE.Vector3) {
    if (camara.distanceToSquared(this.ultima) < 4) return;
    this.ultima.copy(camara);
    const r2 = (Gentio.RADIO + 4) ** 2;
    const datos = (this.cerca.geometry.getAttribute('aPersona') as THREE.InstancedBufferAttribute).array as Float32Array;
    let n = 0;
    for (const q of this.gente) {
      if ((q.x - camara.x) ** 2 + (q.y - camara.y) ** 2 + (q.z - camara.z) ** 2 > r2) continue;
      if (n >= Gentio.MAX_CERCA) break;
      this.cerca.setMatrixAt(n, q.m);
      datos.set(q.datos, n * 4);
      n++;
    }
    this.cerca.count = n;
    this.cerca.instanceMatrix.needsUpdate = true;
    this.cerca.geometry.getAttribute('aPersona').needsUpdate = true;
  }
}

/** Matriz de una persona en p mirando hacia `mira` (horizontal), con su tamaño. */
export function matrizPersona(p: THREE.Vector3, mira: THREE.Vector3, esc: number) {
  const x = new THREE.Vector3(0, 1, 0).cross(mira).normalize();
  const m = new THREE.Matrix4().makeBasis(x.multiplyScalar(esc), new THREE.Vector3(0, esc, 0), mira.clone().multiplyScalar(esc));
  m.setPosition(p);
  return m;
}

/** Coloca el público de pie de las zonas (los de lejos, en grupos de ~60 m). */
export function crearPublico(zonas: ZonaPublico[]) {
  const rnd = aleatorio(2024);
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  const gente: Persona[] = [];
  const trozos: Persona[][] = [];
  for (const z of zonas) {
    const TROZO = 60;
    for (let s0 = z.desde; s0 < z.hasta; s0 += TROZO) {
      const trozo: Persona[] = [];
      const s1 = Math.min(z.hasta, s0 + TROZO);
      for (const lado of [-1, 1])
        for (let s = s0; s < s1; s += z.cada * (0.5 + rnd())) {
          if (z.hueco && Math.abs(s) < z.hueco) continue;
          // Hacia lo alto, más gente
          const k = z.crece ? 0.25 + 0.75 * ((s - z.desde) / (z.hasta - z.desde)) : 1;
          if (rnd() > k * AJUSTES.publico) continue;
          // A veces en grupitos de dos o tres, uno detrás de otro
          const filas = rnd() < 0.3 ? 2 : 1;
          for (let f = 0; f < filas; f++) {
            const lat = lado * (z.lat[0] + rnd() * (z.lat[1] - z.lat[0]) + f * 0.7);
            const ss = s + (rnd() - 0.5) * 0.6;
            puntoEn(ss, lat, p);
            direccionEn(ss, d);
            // Mira hacia la carretera, algo girado hacia los que llegan
            const derecha = new THREE.Vector3(-d.z, 0, d.x);
            const mira = derecha.multiplyScalar(-Math.sign(lat)).addScaledVector(d, -0.75 + (rnd() - 0.5) * 0.6).normalize();
            p.y = alturaFranja(ss, lat, p) - 0.03;
            const m = matrizPersona(p, mira, 0.92 + rnd() * 0.16);
            const q: Persona = { m, x: p.x, y: p.y, z: p.z, datos: [Math.floor(rnd() * 12), Math.floor(rnd() * 5), Math.floor(rnd() * 5), rnd()] };
            trozo.push(q);
            gente.push(q);
          }
        }
      if (trozo.length) trozos.push(trozo);
    }
  }
  console.log('Público:', gente.length, 'personas');
  return new Gentio(gente, trozos, { sombraLejos: true });
}
