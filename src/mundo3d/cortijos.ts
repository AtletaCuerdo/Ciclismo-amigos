/**
 * Cortijos: casas de campo encaladas con tejado de teja, a lo lejos (140-320 m de la carretera).
 * Hechos por código con cajas y prismas; unos 300 triángulos cada uno. Sin sombra propia (quedan
 * fuera del mapa de sombras) y apagados a más de 3 km (allí la niebla ya los tapa).
 */
import * as THREE from 'three';
import { CIRCUITO, CORTIJOS, alturaTerreno } from './mundo';

type Color = [number, number, number];
// Colores en lineal (en pantalla salen más claros)
// En la sierra, casas de piedra con tejado de pizarra (como en la web); en la costa, muy blancas
let sierra = false;
const calColores = () => {
  sierra = CIRCUITO.paisaje === 'sierra';
  CAL = sierra ? [0.3, 0.28, 0.24] : CIRCUITO.paisaje === 'costa' ? [0.9, 0.88, 0.82] : [0.82, 0.78, 0.68];
  ZOCALO = sierra ? [0.16, 0.15, 0.13] : [0.2, 0.17, 0.13];
  TEJA = sierra ? [0.045, 0.05, 0.06] : [0.32, 0.085, 0.035];
  TEJA_OSC = sierra ? [0.03, 0.035, 0.04] : [0.24, 0.06, 0.025];
};
let CAL: Color, ZOCALO: Color, TEJA: Color, TEJA_OSC: Color;
const VENTANA: Color = [0.03, 0.03, 0.035];
const MADERA: Color = [0.12, 0.05, 0.02];

class Constructor {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  idx: number[] = [];
  private añadir(g: THREE.BufferGeometry, c: Color) {
    const base = this.pos.length / 3;
    const P = g.getAttribute('position');
    const N = g.getAttribute('normal');
    for (let i = 0; i < P.count; i++) {
      this.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      this.nor.push(N.getX(i), N.getY(i), N.getZ(i));
      this.col.push(...c);
    }
    const ix = g.index ? Array.from(g.index.array) : [...Array(P.count).keys()];
    for (const i of ix) this.idx.push(base + i);
  }
  caja(w: number, h: number, d: number, x: number, y: number, z: number, c: Color) {
    this.añadir(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
  }
  /** Tejado a dos aguas a lo largo de x: ancho w (x), fondo d (z), arranca en y y sube h. */
  tejado(w: number, d: number, h: number, x: number, y: number, z: number) {
    const a = w / 2 + 0.35;
    const b = d / 2 + 0.45;
    const t = y + h;
    // Dos faldones (cada uno un rectángulo inclinado) y los dos piñones (triángulos de pared)
    const faldon = (sz: number) => {
      const g = new THREE.BufferGeometry();
      const v = [-a, y - 0.15, sz * b, a, y - 0.15, sz * b, a, t, 0, -a, t, 0].map((n, i) => n + [x, 0, z][i % 3]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      g.setIndex(sz > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
      g.computeVertexNormals();
      this.añadir(g, sz > 0 ? TEJA : TEJA_OSC);
      // Cara de abajo (alero visto desde el suelo)
      const g2 = g.clone();
      g2.setIndex(sz > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
      g2.computeVertexNormals();
      this.añadir(g2, TEJA_OSC);
    };
    faldon(1);
    faldon(-1);
    for (const sx of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const xx = x + sx * (w / 2);
      g.setAttribute('position', new THREE.Float32BufferAttribute([xx, y, z - d / 2, xx, y, z + d / 2, xx, t - 0.05, z], 3));
      g.setIndex(sx > 0 ? [0, 2, 1] : [0, 1, 2]);
      g.computeVertexNormals();
      this.añadir(g, CAL);
    }
  }
  /** Ventanas (y alguna puerta) en las dos fachadas largas de un bloque. */
  huecos(w: number, d: number, x: number, z: number, plantas: number, puerta: boolean) {
    const n = Math.max(2, Math.floor(w / 3));
    for (const sz of [-1, 1])
      for (let i = 0; i < n; i++) {
        const xx = x - w / 2 + (w / n) * (i + 0.5);
        for (let p = 0; p < plantas; p++) {
          if (puerta && p === 0 && i === Math.floor(n / 2) && sz > 0) {
            this.caja(1.3, 2.3, 0.08, xx, 0.05, z + sz * (d / 2), MADERA);
            continue;
          }
          this.caja(0.85, 1.05, 0.06, xx, 1.0 + p * 2.6, z + sz * (d / 2), VENTANA);
        }
      }
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}

function cortijo(variante: number) {
  const k = new Constructor();
  if (variante === 3) {
    // Campanario: torre con huecos de campana y tejado
    k.caja(4.2, 17, 4.2, 0, -1.2, 0, CAL);
    for (const [x, z] of [[0, 2.1], [0, -2.1]]) k.caja(1.2, 2, 0.1, x, 11.5, z, VENTANA);
    for (const x of [2.1, -2.1]) k.caja(0.1, 2, 1.2, x, 11.5, 0, VENTANA);
    k.tejado(4.2, 4.2, 2.6, 0, 15.8, 0);
    k.caja(10, 6.2, 7, 0, -1.2, -5.4, CAL); // nave de la iglesia
    k.tejado(10, 7, 2, 0, 5, -5.4);
    return k.geometria();
  }
  // Casa principal (2 plantas en la variante 0)
  const plantas = variante === 0 ? 2 : 1;
  const W = variante === 2 ? 11 : 14;
  const D = 7.5;
  const H = plantas * 2.6 + 0.6;
  k.caja(W, H + 1.2, D, 0, -1.2, 0, CAL); // (se mete 1,2 m en el suelo por si hay cuesta)
  k.caja(W + 0.04, 1.6, D + 0.04, 0, -1.2, 0, ZOCALO);
  k.tejado(W, D, 2.2, 0, H, 0);
  k.huecos(W, D, 0, 0, plantas, true);
  // Chimenea
  k.caja(0.7, 1.6, 0.7, W * 0.3, H + 1.2, -1.2, CAL);
  // Nave o pajar a un lado, más baja
  const w2 = 9;
  const d2 = 6;
  const x2 = W / 2 + w2 / 2 - 0.3;
  const z2 = variante === 1 ? 3.5 : -1;
  k.caja(w2, 3.4 + 1.2, d2, x2, -1.2, z2, CAL);
  k.caja(w2 + 0.04, 1.5, d2 + 0.04, x2, -1.2, z2, ZOCALO);
  k.tejado(w2, d2, 1.5, x2, 3.4, z2);
  k.caja(3.2, 2.8, 0.08, x2, 0.05, z2 + d2 / 2, MADERA); // portón
  // Tapia del corral
  if (variante !== 2) {
    k.caja(0.35, 1.6, 12, -W / 2 - 6, -0.5, 4, CAL);
    k.caja(6, 1.6, 0.35, -W / 2 - 3, -0.5, 10, CAL);
  }
  return k.geometria();
}

const piezas: { o: THREE.Object3D; centro: THREE.Vector3 }[] = [];

export function crearCortijos(escena: THREE.Object3D) {
  calColores();
  piezas.length = 0;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const geos = [0, 1, 2, 3].map(cortijo);
  const grupo = new THREE.Group();
  grupo.name = 'cortijos';
  for (const c of CORTIJOS) {
    const m = new THREE.Mesh(geos[c.variante], mat);
    // La altura del suelo: la más baja bajo la casa, para que no quede ninguna esquina al aire
    let y = Infinity;
    for (const [dx, dz] of [[0, 0], [-9, -5], [9, -5], [-9, 5], [9, 5], [15, 0]]) {
      const ca = Math.cos(c.giro), sa = Math.sin(c.giro);
      y = Math.min(y, alturaTerreno(c.x + dx * ca + dz * sa, c.z - dx * sa + dz * ca));
    }
    m.position.set(c.x, y, c.z);
    m.rotation.y = c.giro;
    m.receiveShadow = true;
    grupo.add(m);
    piezas.push({ o: m, centro: m.position.clone() });
  }
  escena.add(grupo);
}

export function actualizarCortijos(camara: THREE.Vector3) {
  for (const p of piezas) p.o.visible = p.centro.distanceToSquared(camara) < 3000 * 3000;
}
