/**
 * Piezas del paisaje de la web que faltaban en el Taller: carteles de las subidas, muros de piedra
 * seca, montañas al fondo y molinos de viento. (Los taludes están en mundo.ts + suelo.ts, porque
 * son parte del terreno; los caseríos y el campanario, en CORTIJOS + cortijos.ts.)
 * Las nubes de la web no hacen falta: aquí ya las trae el cielo fotográfico.
 */
import * as THREE from 'three';
import {
  CIRCUITO, LONGITUD, aleatorio, alturaTerreno, cercano, costa, direccionEn, distanciaMar, enLago, fbm, fondo, ocupado, puntoEn, ruido,
  suave, subidasConNombre, talud, tr,
} from './mundo';
import { ALTITUD_MAX, SUBIDAS, altitud, enVuelta, pendiente } from '../recorrido/perfil';
import { alturaFranja } from './suelo';
import { U } from './sombreado';

const piezas: { o: THREE.Object3D; centro: THREE.Vector3; hasta: number }[] = [];

// --- Carteles de las subidas ---

function texturaCartel(texto: string, fondoC: string, w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = fondoC;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.strokeRect(8, 8, w - 16, h - 16);
  const lineas = texto.split('\n');
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${Math.round((h / lineas.length) * 0.56)}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;
  lineas.forEach((t, i) => g.fillText(t, w / 2, (h * (i + 0.54)) / lineas.length, w - 50));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function crearCarteles(grupo: THREE.Group) {
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.5, metalness: 0.5 });
  const texturas = new Map<string, THREE.Texture>();
  const cartel = (s: number, texto: string, ancho: number, color: string, alto = 1.15) => {
    const p = puntoEn(s, 6.2);
    if (ocupado(p.x, p.z, 3)) return;
    const d = direccionEn(s);
    const g = new THREE.Group();
    g.position.set(p.x, alturaFranja(s, 6.2) - 0.1, p.z);
    g.rotation.y = Math.atan2(-d.x, -d.z); // de cara al que llega
    const clave = texto + color;
    if (!texturas.has(clave)) texturas.set(clave, texturaCartel(texto, color, Math.round(ancho * 120), Math.round(alto * 120)));
    const y = 2.5 + alto / 2;
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshStandardMaterial({ map: texturas.get(clave)!, roughness: 0.5 }));
    placa.position.set(0, y, 0.05);
    const dorso = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, 0.06), metal);
    dorso.position.set(0, y, 0);
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, y, 6), metal);
    poste.position.set(0, y / 2, -0.07);
    poste.castShadow = dorso.castShadow = true;
    g.add(placa, dorso, poste);
    grupo.add(g);
    piezas.push({ o: g, centro: g.position.clone(), hasta: 350 });
  };
  const pct = (g: number) => `${g.toFixed(g < 10 ? 1 : 0).replace('.', ',')} %`;
  // Cima: nombre y altitud, en las subidas cronometradas
  for (const t of subidasConNombre()) cartel(t.fin + 15, `${t.nombre}\n${Math.round(altitud(t.fin))} m`, 4.6, '#1d4f91', 1.7);
  for (const t of SUBIDAS) {
    if (t.pendienteMedia < 2.5) continue;
    const largo = ((t.fin - t.inicio) / 1000).toFixed(1).replace('.', ',');
    cartel(t.inicio - 120, `${largo} km al ${pct(t.pendienteMedia)} · +${Math.round(t.desnivel)} m`, 4.6, '#1f5a2a');
    for (let s = t.inicio + 500; s < t.fin - 150; s += 500) {
      const g = pendiente(s);
      cartel(s, pct(g), 2, g >= 7 ? '#a3221b' : g >= 5 ? '#c26512' : '#1f5a2a');
    }
  }
}

// --- Muros de piedra seca (a tramos; más en la sierra) ---

function crearMuros(grupo: THREE.Group) {
  const rnd = aleatorio(321);
  const sierra = CIRCUITO.paisaje === 'sierra';
  const geo = new THREE.IcosahedronGeometry(0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true });
  const p = new THREE.Vector3();
  for (let t = 0; t < (sierra ? 16 : 9); t++) {
    const s0 = rnd() * LONGITUD;
    const largo = 80 + rnd() * 200;
    const lado = rnd() < 0.5 ? -1 : 1;
    const lat0 = lado * (12.5 + rnd() * 3);
    if (!sierra && Math.abs(pendiente(s0)) < 1.2) continue;
    // En trozos de 60 m para apagar los lejanos
    for (let a = 0; a < largo; a += 60) {
      const ms: THREE.Matrix4[] = [];
      const cs: THREE.Color[] = [];
      for (let d = a; d < Math.min(largo, a + 60); d += 0.75) {
        const s = enVuelta(s0 + d);
        if (talud(s, lat0) > 0.1 || alturaFranja(s, lat0) < altitud(s) - 4) continue;
        for (const fila of [0, 1]) {
          const lat = lat0 + (rnd() - 0.5) * 0.15;
          puntoEn(s + fila * 0.35, lat, p);
          if (ocupado(p.x, p.z, 5)) continue;
          const e = 0.75 + rnd() * 0.45;
          ms.push(
            new THREE.Matrix4().compose(
              new THREE.Vector3(p.x, alturaFranja(s, lat, p) + 0.12 + fila * 0.4, p.z),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, rnd() * 3)),
              new THREE.Vector3(e * 1.15, e * 0.75, e * 0.95),
            ),
          );
          const g = 0.13 + rnd() * 0.1;
          cs.push(new THREE.Color(g * 1.05, g, g * 0.92));
        }
      }
      if (!ms.length) continue;
      const im = new THREE.InstancedMesh(geo, mat, ms.length);
      ms.forEach((m, i) => (im.setMatrixAt(i, m), im.setColorAt(i, cs[i])));
      im.computeBoundingSphere();
      im.receiveShadow = true;
      im.name = 'muro';
      grupo.add(im);
      piezas.push({ o: im, centro: im.boundingSphere!.center.clone(), hasta: 260 });
    }
  }
}

// --- Montañas al fondo ---

/** Crestas (ruido «doblado»): 0-1, con filos en lo alto. */
function crestas(x: number, z: number) {
  let v = 0, a = 0.55, f = 1;
  for (let o = 0; o < 4; o++) {
    v += a * (1 - Math.abs(2 * ruido(x * f + o * 17.3, z * f - o * 9.1) - 1));
    a *= 0.5;
    f *= 2.07;
  }
  return Math.min(1, v);
}

/** Cordillera en anillo, de donde acaba el terreno a 8,4 km, en 8 gajos (solo se dibujan los que se ven). */
function crearMontanas(grupo: THREE.Group, bruma: THREE.Color) {
  const nA = 256, nR = 26, R1 = 8400;
  const cx = tr.centroX, cz = tr.centroZ;
  const lejania = new Float32Array(nA);
  let minimo = Infinity;
  for (let k = 0; k < tr.n; k++) {
    const dx = tr.x[k] - cx, dz = tr.z[k] - cz;
    const i = Math.round(((Math.atan2(dz, dx) / (Math.PI * 2) + 1) % 1) * nA) % nA;
    lejania[i] = Math.max(lejania[i], Math.hypot(dx, dz));
  }
  for (const l of lejania) if (l > 0) minimo = Math.min(minimo, l);
  const v = Math.round(nA / 24);
  const r0 = Array.from({ length: nA }, (_, i) => {
    let m = minimo;
    for (let d = -v; d <= v; d++) m = Math.max(m, lejania[(i + d + nA) % nA]);
    return Math.min(R1 - 2500, m + 800); // justo antes de que acabe el terreno (900 m)
  });
  const altura = (x: number, z: number, r: number, ini: number) => {
    const macizo = 0.45 + 0.9 * fbm(x / 7000 + 3, z / 7000 - 2);
    const h = 120 + 1150 * crestas(x / 2300, z / 2300) ** 1.25 * macizo;
    const monte = fondo(x, z) - 4 + suave(ini, ini + 1900, r) * h;
    return costa ? THREE.MathUtils.lerp(monte, -40, suave(-1500, -150, distanciaMar(x, z))) : monte;
  };
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  // Perspectiva aérea: lo lejano se funde con el color del horizonte
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBruma = { value: bruma };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBruma; varying vec3 vMundo;')
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight = mix(outgoingLight, uBruma, clamp(0.22 + 0.5 * smoothstep(1200.0, 7500.0, distance(vMundo.xz, cameraPosition.xz)) - 0.00012 * (vMundo.y - cameraPosition.y), 0.0, 0.9));
#include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'montanas';
  const C = (h: number) => new THREE.Color(h);
  const prado = C(0x5b7a3a), bosque = C(0x2c4526), roca = C(0x7a746b), nieve = C(0xf2f5f8);
  // La nieve, solo en lo más alto (en la Sierra la carretera ya va alta y salía todo blanco)
  const NIEVE = Math.max(950, ALTITUD_MAX + 620);
  const GAJOS = 8, n = nA / GAJOS;
  for (let g = 0; g < GAJOS; g++) {
    const pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= nR; j++)
      for (let i = 0; i <= n; i++) {
        const k = (g * n + i) % nA;
        const a = (k / nA) * Math.PI * 2;
        const r = r0[k] + (R1 - r0[k]) * (j / nR) ** 1.4;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        pos.push(x, altura(x, z, r, r0[k]), z);
        if (j < nR && i < n) {
          const q = j * (n + 1) + i, b = q + n + 1;
          idx.push(q, q + 1, b, q + 1, b + 1, b);
        }
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const nor = geo.getAttribute('normal');
    const col: number[] = [];
    const c = new THREE.Color();
    for (let q = 0; q < nor.count; q++) {
      const x = pos[q * 3], y = pos[q * 3 + 1], z = pos[q * 3 + 2];
      const inc = 1 - Math.abs(nor.getY(q));
      c.copy(prado).lerp(bosque, suave(0.35, 0.65, fbm(x / 400, z / 400)) * (1 - suave(NIEVE - 400, NIEVE - 100, y)));
      c.lerp(roca, Math.min(1, suave(0.18, 0.4, inc) + suave(NIEVE - 150, NIEVE + 60, y) * 0.8));
      c.lerp(nieve, 0.85 * suave(NIEVE + 400 * inc, NIEVE + 160 + 400 * inc, y));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const malla = new THREE.Mesh(geo, mat);
    malla.name = 'montana';
    grupo.add(malla);
  }
}

// --- Molinos de viento (giran en la tarjeta gráfica: 2 dibujos en total) ---

function crearMolinos(grupo: THREE.Group) {
  const rnd = aleatorio(5);
  const ms: THREE.Matrix4[] = [];
  for (let i = 0; i < 400 && ms.length < 8; i++) {
    const lado = rnd() < 0.5 ? -1 : 1;
    const p = puntoEn(rnd() * LONGITUD, lado * (420 + rnd() * 430));
    const c = cercano(p.x, p.z);
    if (c.distancia < 380 || enLago(p.x, p.z, 100)) continue;
    const h = alturaTerreno(p.x, p.z, c);
    if (h < 70) continue; // en lo alto de las colinas
    if (ms.some((m) => Math.hypot(m.elements[12] - p.x, m.elements[14] - p.z) < 160)) continue;
    ms.push(new THREE.Matrix4().makeRotationY(rnd() * 6.28).setPosition(p.x, h - 1, p.z));
  }
  if (!ms.length) return;
  const blanco = new THREE.MeshStandardMaterial({ color: 0xeef1f4, roughness: 0.5 });
  const giro = blanco.clone();
  giro.onBeforeCompile = (sh) => {
    sh.uniforms.uTiempo = U.uTiempo;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTiempo;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
{ float a = uTiempo * 0.8 + instanceMatrix[3].x; float ca = cos(a), sa = sin(a); transformed.yz = mat2(ca, sa, -sa, ca) * (transformed.yz - vec2(63.0, 0.0)) + vec2(63.0, 0.0); }`,
    );
  };
  giro.customProgramCacheKey = () => 'molino';
  const poner = (geo: THREE.BufferGeometry, m: THREE.Material) => {
    const im = new THREE.InstancedMesh(geo, m, ms.length);
    ms.forEach((x, i) => im.setMatrixAt(i, x));
    im.frustumCulled = false;
    im.name = 'molino';
    grupo.add(im);
  };
  poner(juntar([new THREE.CylinderGeometry(0.9, 1.8, 62, 10, 1, true).translate(0, 31, 0), new THREE.BoxGeometry(6, 2.6, 2.6).translate(0.5, 63, 0)]), blanco);
  poner(juntar([0, 1, 2].map((k) => new THREE.BoxGeometry(0.3, 26, 1.5).translate(0, 13.5, 0).rotateX((k * Math.PI * 2) / 3).translate(3.8, 63, 0))), giro);
}

function juntar(geos: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (const g of geos) {
    const b = pos.length / 3;
    pos.push(...g.getAttribute('position').array);
    nor.push(...g.getAttribute('normal').array);
    for (const i of g.index!.array) idx.push(b + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

export function crearPaisaje(escena: THREE.Object3D, bruma: THREE.Color) {
  piezas.length = 0;
  const grupo = new THREE.Group();
  grupo.name = 'paisaje';
  const t0 = performance.now();
  crearCarteles(grupo);
  crearMuros(grupo);
  crearMontanas(grupo, bruma);
  crearMolinos(grupo);
  console.log('Paisaje en', Math.round(performance.now() - t0), 'ms');
  escena.add(grupo);
}

export function actualizarPaisaje(camara: THREE.Vector3) {
  for (const p of piezas) p.o.visible = p.centro.distanceToSquared(camara) < p.hasta * p.hasta;
}
