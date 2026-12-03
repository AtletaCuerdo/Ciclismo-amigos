/**
 * Paradas y cruces de la web (paradas.ts y CRUCES de circuitos.ts), con más detalle:
 *  - Gasolinera (tienda, marquesina con luces, surtidores, tótem de precios), cafetería (toldo a
 *    rayas, terraza con sombrillas, macetas), bar (terraza, barriles, pizarra) y clínica de
 *    fisioterapia (cruz verde, ventanales, banco). Con algunos clientes sentados en las terrazas.
 *  - Cartel azul de dirección 80 m antes de cada cruce (los ramales los pone suelo.ts).
 * Cada parada se junta en unas pocas mallas (una por material) y se apaga a más de 1,2 km.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PARADAS_AQUI, RAMALES, aleatorio, direccionEn, puntoEn } from './mundo';
import { INFO_PARADA, LADO_PARADA_M } from '../recorrido/paradas';
import { circuitoPorId } from '../recorrido/circuitos';
import { altitud } from '../recorrido/perfil';
import { Gentio, matrizPersona, type Persona } from './publico';

const LETRA = (px: number) => `800 ${px}px "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;

function lienzo(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
}
function textura(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Rótulo: fondo de color, texto blanco (con su emoji) y un filo claro. */
function texturaRotulo(texto: string, fondo: string, ancho = 512, alto = 128) {
  const { c, g } = lienzo(ancho, alto);
  g.fillStyle = fondo;
  g.fillRect(0, 0, ancho, alto);
  g.strokeStyle = 'rgba(255,255,255,0.85)';
  g.lineWidth = alto * 0.05;
  g.strokeRect(alto * 0.06, alto * 0.06, ancho - alto * 0.12, alto - alto * 0.12);
  g.fillStyle = '#ffffff';
  g.font = LETRA(alto * 0.56);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texto, ancho / 2, alto * 0.54, ancho * 0.9);
  return textura(c);
}

// --- Materiales compartidos ---
const M = {
  blanco: new THREE.MeshStandardMaterial({ color: 0xeeebe4, roughness: 0.85 }),
  crema: new THREE.MeshStandardMaterial({ color: 0xe9d9bb, roughness: 0.9 }),
  ladrillo: new THREE.MeshStandardMaterial({ color: 0xa8603c, roughness: 0.92 }),
  madera: new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.8 }),
  oscuro: new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.35, metalness: 0.8 }),
  cristal: new THREE.MeshStandardMaterial({ color: 0x18263a, roughness: 0.08, metalness: 0.4, envMapIntensity: 1.6 }),
  asfalto: new THREE.MeshStandardMaterial({ color: 0x3d4146, roughness: 0.95 }),
  acera: new THREE.MeshStandardMaterial({ color: 0x9c9890, roughness: 0.95 }),
  zocalo: new THREE.MeshStandardMaterial({ color: 0x8a8178, roughness: 0.95 }),
  planta: new THREE.MeshStandardMaterial({ color: 0x2f5a22, roughness: 0.9 }),
  terracota: new THREE.MeshStandardMaterial({ color: 0xa4552e, roughness: 0.9 }),
  luz: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6e0, emissiveIntensity: 1.1 }),
  verde: new THREE.MeshStandardMaterial({ color: 0x1fa055, emissive: 0x19c060, emissiveIntensity: 0.6, roughness: 0.4 }),
};
const colorDe = new Map<string, THREE.MeshStandardMaterial>();
const deColor = (c: string) => {
  if (!colorDe.has(c)) colorDe.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  return colorDe.get(c)!;
};

/** Junta piezas sueltas por material: cada parada queda en unas pocas mallas. */
class Obra {
  private piezas = new Map<THREE.Material, THREE.BufferGeometry[]>();
  readonly sueltas: THREE.Object3D[] = [];
  pon(g: THREE.BufferGeometry, m: THREE.Material) {
    const geo = g.index ? g : g.setIndex([...Array(g.getAttribute('position').count).keys()]);
    for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
    if (!this.piezas.has(m)) this.piezas.set(m, []);
    this.piezas.get(m)!.push(geo);
  }
  caja(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, giroX = 0) {
    this.pon(new THREE.BoxGeometry(w, h, d).rotateX(giroX).translate(x, y, z), m);
  }
  cilindro(r: number, h: number, m: THREE.Material, x: number, y: number, z: number, lados = 8, r2 = r) {
    this.pon(new THREE.CylinderGeometry(r, r2, h, lados).translate(x, y, z), m);
  }
  /** Plano con textura propia (rótulos): va aparte, sin juntar. */
  plano(w: number, h: number, mapa: THREE.Texture, x: number, y: number, z: number, giroY = 0, brillo = 0) {
    const mat = new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.5, emissive: brillo ? 0xffffff : 0x000000, emissiveMap: brillo ? mapa : null, emissiveIntensity: brillo });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    p.position.set(x, y, z);
    p.rotation.y = giroY;
    this.sueltas.push(p);
  }
  montar(grupo: THREE.Group) {
    for (const [m, geos] of this.piezas) {
      const malla = new THREE.Mesh(mergeGeometries(geos), m);
      malla.castShadow = m !== M.asfalto && m !== M.acera && m !== M.luz;
      malla.receiveShadow = true;
      grupo.add(malla);
    }
    grupo.add(...this.sueltas);
  }
}

/** Mesa de terraza con dos sillas y sombrilla. Devuelve dónde se sientan (x, z, giro). */
function mesa(o: Obra, x: number, z: number, lona: THREE.Material, sombrilla = true): [number, number, number][] {
  o.cilindro(0.42, 0.04, M.blanco, x, 0.74, z, 12);
  o.cilindro(0.04, 0.72, M.metal, x, 0.37, z, 6);
  o.cilindro(0.25, 0.03, M.metal, x, 0.015, z, 8);
  const sillas: [number, number, number][] = [];
  for (const lado of [-1, 1]) {
    const sx = x + lado * 0.75;
    o.caja(0.42, 0.04, 0.42, M.madera, sx, 0.45, z);
    o.caja(0.04, 0.5, 0.42, M.madera, sx + lado * 0.2, 0.7, z);
    for (const [a, b] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) o.caja(0.03, 0.45, 0.03, M.metal, sx + a, 0.22, z + b);
    sillas.push([sx, z, lado > 0 ? -Math.PI / 2 : Math.PI / 2]);
  }
  if (sombrilla) {
    o.cilindro(0.025, 2.3, M.blanco, x, 1.15, z, 6);
    o.pon(new THREE.ConeGeometry(1.45, 0.45, 8, 1, true).translate(x, 2.35, z), lona);
  }
  return sillas;
}

/** Maceta con un arbusto redondo. */
function maceta(o: Obra, x: number, z: number, alto = 0.9) {
  o.cilindro(0.3, 0.5, M.terracota, x, 0.25, z, 8, 0.22);
  o.pon(new THREE.IcosahedronGeometry(0.42 * alto, 1).scale(1, 1.15, 1).translate(x, 0.5 + 0.42 * alto, z), M.planta);
}

/** Construye una parada en coordenadas locales: fachada mirando a +Z (hacia la carretera). */
function construir(tipo: keyof typeof INFO_PARADA, rnd: () => number): { obra: Obra; sillas: [number, number, number][] } {
  const info = INFO_PARADA[tipo];
  const o = new Obra();
  const color = deColor(info.color);
  const sillas: [number, number, number][] = [];
  const hasta = LADO_PARADA_M + 4 - 4; // del borde de la carretera (lateral 4) a la fachada
  // Explanada de asfalto y acera delante de la fachada; zócalo por si el terreno baja
  o.pon(new THREE.PlaneGeometry(20, hasta).rotateX(-Math.PI / 2).translate(0, 0.03, hasta / 2), M.asfalto);
  o.caja(14, 0.16, 2.2, M.acera, 0, 0.08, 0.1);
  o.caja(13, 2.2, 10, M.zocalo, 0, -1.05, -5.5);
  const rotulo = texturaRotulo(`${info.emoji} ${info.rotulo}`, info.color);
  if (tipo === 'gasolinera') {
    // Tienda
    o.caja(10, 3.6, 7, M.blanco, 0, 1.8, -4.6);
    o.caja(10.06, 0.55, 7.06, color, 0, 3.35, -4.6);
    o.caja(5, 2.3, 0.08, M.cristal, -1.8, 1.3, -1.06);
    o.caja(1.3, 2.3, 0.08, M.cristal, 2.6, 1.15, -1.06);
    o.plano(6.5, 0.9, rotulo, 0, 3.36, -1.05 + 0.04, 0, 0.25);
    // Marquesina con luces, sobre los surtidores
    o.caja(14, 0.7, 7.5, M.blanco, 0, 5.05, 5);
    o.caja(14.06, 0.32, 7.56, color, 0, 4.62, 5);
    for (const [x, z] of [[-3.2, 3], [3.2, 3], [-3.2, 7], [3.2, 7]]) o.caja(0.4, 4.7, 0.4, M.blanco, x, 2.35, z);
    for (const x of [-5, -1.7, 1.7, 5]) for (const z of [3.2, 6.8]) o.caja(1.1, 0.04, 0.5, M.luz, x, 4.45, z);
    // Isletas con dos surtidores cada una
    for (const x of [-3.2, 3.2]) {
      o.caja(1.4, 0.18, 5, M.acera, x, 0.09, 5);
      for (const z of [4, 6]) {
        o.caja(0.8, 1.8, 0.55, color, x, 1.08, z);
        o.caja(0.82, 0.45, 0.57, M.blanco, x, 1.75, z);
        o.caja(0.5, 0.3, 0.02, M.cristal, x, 1.45, z + 0.29);
        o.caja(0.5, 0.3, 0.02, M.cristal, x, 1.45, z - 0.29);
        o.cilindro(0.03, 0.6, M.oscuro, x + 0.43, 1.1, z, 5);
      }
    }
    o.plano(5, 0.7, rotulo, 0, 4.98, 8.76, 0, 0.25);
    // Tótem de precios junto a la carretera
    const { c, g } = lienzo(128, 256);
    g.fillStyle = info.color;
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = '#ffffff';
    g.font = LETRA(54);
    g.textAlign = 'center';
    g.fillText('⛽', 64, 62);
    g.fillStyle = '#101418';
    g.fillRect(10, 92, 108, 150);
    g.fillStyle = '#ffd34d';
    g.font = LETRA(30);
    ['1,59', '1,52', '1,68'].forEach((t, i) => g.fillText(t, 64, 128 + i * 46));
    const tTotem = textura(c);
    o.caja(1.3, 5.2, 0.4, M.blanco, 8.8, 2.6, 11.5);
    o.plano(1.2, 2.4, tTotem, 8.8, 3.8, 11.71, 0, 0.3);
  } else if (tipo === 'cafeteria') {
    o.caja(10, 4.2, 7, M.crema, 0, 2.1, -4.6);
    o.caja(10.1, 0.35, 7.1, M.madera, 0, 4.25, -4.6);
    o.caja(3.2, 2.4, 0.08, M.cristal, -2.8, 1.5, -1.06);
    o.caja(2.4, 2.4, 0.08, M.cristal, 3.1, 1.5, -1.06);
    o.caja(1.3, 2.35, 0.1, M.madera, 0.4, 1.18, -1.06);
    o.plano(6, 0.9, rotulo, 0, 3.7, -1.05 + 0.05, 0, 0.15);
    // Toldo a rayas
    const { c, g } = lienzo(256, 32);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#f6efe2' : info.color;
      g.fillRect(i * 16, 0, 16, 32);
    }
    const toldo = new THREE.MeshStandardMaterial({ map: textura(c), roughness: 0.85, side: THREE.DoubleSide });
    const t = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.6).rotateX(-Math.PI / 2 + 0.38).translate(0, 3.05, 0.2), toldo);
    t.castShadow = true;
    o.sueltas.push(t);
    const lona = deColor(info.color);
    for (const [x, z] of [[-3, 3.4], [0.2, 4.8], [3.3, 3.2]]) sillas.push(...mesa(o, x, z, lona, x !== 0.2));
    for (const x of [-4.8, 4.8]) maceta(o, x, 1.4);
  } else if (tipo === 'bar') {
    o.caja(9, 4.2, 7, M.ladrillo, 0, 2.1, -4.6);
    o.caja(9.1, 0.45, 7.1, M.madera, 0, 4.4, -4.6);
    o.caja(2.4, 2.2, 0.08, M.cristal, -2.4, 1.5, -1.06);
    o.caja(1.4, 2.35, 0.1, M.oscuro, 1.9, 1.18, -1.06);
    o.plano(4.6, 0.95, rotulo, 0, 3.55, -1.05 + 0.05, 0, 0.15);
    // Pizarra del menú y barriles
    const { c, g } = lienzo(128, 160);
    g.fillStyle = '#1c2420';
    g.fillRect(0, 0, 128, 160);
    g.fillStyle = '#f2efe6';
    g.font = LETRA(22);
    g.textAlign = 'center';
    ['TAPAS', 'Tortilla', 'Bravas', 'Caña  2€'].forEach((t, i) => g.fillText(t, 64, 34 + i * 34));
    o.caja(0.7, 1.1, 0.06, M.madera, 4, 0.6, 0.3, -0.12);
    o.plano(0.6, 0.75, textura(c), 4, 0.7, 0.36, 0);
    for (const [x, z] of [[-4.2, 1], [-3.6, 1.4]]) o.cilindro(0.3, 0.85, M.madera, x, 0.43, z, 10, 0.27);
    const lona = deColor(info.color);
    for (const [x, z] of [[-2.6, 3.6], [0.6, 5], [3.4, 3.4]]) sillas.push(...mesa(o, x, z, lona));
  } else {
    o.caja(11, 5.2, 7, M.blanco, 0, 2.6, -4.6);
    o.caja(11.06, 0.7, 7.06, color, 0, 0.35, -4.6);
    for (const x of [-3.6, 0, 3.6]) o.caja(2.6, 1.5, 0.08, M.cristal, x, 3.6, -1.06);
    o.caja(2.2, 2.4, 0.08, M.cristal, -2.6, 1.5, -1.06);
    o.caja(1.7, 2.4, 0.08, M.cristal, 1.4, 1.5, -1.06);
    o.plano(6.8, 0.9, rotulo, 0, 4.75, -1.05 + 0.05, 0, 0.15);
    // Cruz verde luminosa en la esquina, de cara a los que llegan
    o.caja(1.5, 0.48, 0.16, M.verde, 4.6, 4.4, -0.9);
    o.caja(0.48, 1.5, 0.16, M.verde, 4.6, 4.4, -0.9);
    // Banco y macetas
    o.caja(1.8, 0.08, 0.45, M.madera, 3.2, 0.45, 0.8);
    for (const x of [2.5, 3.9]) o.caja(0.08, 0.45, 0.4, M.metal, x, 0.22, 0.8);
    for (const x of [-5, 5.6]) maceta(o, x, 0.9, 1.2);
  }
  void rnd;
  return { obra: o, sillas };
}

const piezas: { o: THREE.Object3D; centro: THREE.Vector3 }[] = [];
let clientes: Gentio | null = null;

export function crearParadas(escena: THREE.Object3D) {
  piezas.length = 0;
  clientes = null;
  const rnd = aleatorio(515);
  const gente: Persona[] = [];
  const centro = new THREE.Vector3();
  for (const p of PARADAS_AQUI) {
    const grupo = new THREE.Group();
    grupo.name = 'parada-' + p.tipo;
    const y = altitud(p.s) + 0.02;
    grupo.position.set(p.x, y, p.z);
    puntoEn(p.s, 0, centro);
    grupo.lookAt(centro.x, y, centro.z); // la fachada (+Z) mira a la carretera
    const { obra, sillas } = construir(p.tipo, rnd);
    obra.montar(grupo);
    grupo.updateMatrixWorld(true);
    escena.add(grupo);
    piezas.push({ o: grupo, centro: grupo.position.clone() });
    // Clientes en la mitad de las sillas, mirando a su mesa
    for (const [sx, sz, giro] of sillas) {
      if (rnd() < 0.45) continue;
      // Asiento a 0,47 m; la cadera de la figura sentada está a 0,82
      const pos = new THREE.Vector3(sx, 0.47 - 0.82, sz).applyMatrix4(grupo.matrixWorld);
      const mira = new THREE.Vector3(Math.sin(giro), 0, Math.cos(giro)).transformDirection(grupo.matrixWorld);
      mira.y = 0;
      mira.normalize();
      const m = matrizPersona(pos, mira, 0.95 + rnd() * 0.1);
      gente.push({ m, x: pos.x, y: pos.y, z: pos.z, datos: [Math.floor(rnd() * 12), Math.floor(rnd() * 5), Math.floor(rnd() * 5), rnd()] });
    }
  }
  if (gente.length) {
    // Una sola persona por trozo lejano no merece la pena: de lejos se juntan todas en uno
    clientes = new Gentio(gente, [gente], { sentado: true, tranquilo: true, sombraLejos: true });
    escena.add(...clientes.lejos, clientes.cerca);
  }
  crearCartelesCruce(escena);
}

/** Cartel azul de dirección 80 m antes de cada cruce, a la derecha, con los dos destinos. */
function crearCartelesCruce(escena: THREE.Object3D) {
  const porCruce = new Map<number, { izq?: string; der?: string }>();
  for (const r of RAMALES) {
    const c = porCruce.get(r.s) ?? {};
    c[r.lado < 0 ? 'izq' : 'der'] = circuitoPorId(r.destino).nombre;
    porCruce.set(r.s, c);
  }
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (const [s, c] of porCruce) {
    const lineas = [c.izq ? `← ${c.izq}` : '', c.der ? `${c.der} →` : ''].filter(Boolean);
    const { c: cv, g } = lienzo(1024, 160 * lineas.length + 40);
    g.fillStyle = '#1d4f91';
    g.fillRect(0, 0, cv.width, cv.height);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 10;
    g.strokeRect(14, 14, cv.width - 28, cv.height - 28);
    g.fillStyle = '#ffffff';
    g.font = LETRA(86);
    g.textBaseline = 'middle';
    lineas.forEach((t, i) => {
      g.textAlign = t.startsWith('←') ? 'left' : 'right';
      g.fillText(t, t.startsWith('←') ? 50 : cv.width - 50, 20 + 160 * i + 84, cv.width - 100);
    });
    const alto = 5.6 * (cv.height / cv.width);
    const grupo = new THREE.Group();
    const sc = s - 80;
    puntoEn(sc, 6.2, p);
    direccionEn(sc, d);
    grupo.position.set(p.x, altitud(sc), p.z);
    grupo.rotation.y = Math.atan2(-d.x, -d.z); // de cara a los que llegan
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(5.6, alto), new THREE.MeshStandardMaterial({ map: textura(cv), roughness: 0.45 }));
    placa.position.set(0, 2.4 + alto / 2, 0.06);
    const trasera = new THREE.Mesh(new THREE.BoxGeometry(5.66, alto + 0.06, 0.08), M.metal);
    trasera.position.set(0, 2.4 + alto / 2, 0);
    grupo.add(placa, trasera);
    for (const x of [-2, 2]) {
      const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4 + alto, 8), M.metal);
      poste.position.set(x, (2.4 + alto) / 2, -0.08);
      poste.castShadow = true;
      grupo.add(poste);
    }
    trasera.castShadow = true;
    escena.add(grupo);
    piezas.push({ o: grupo, centro: grupo.position.clone() });
  }
}

/** Solo se dibuja lo que está a menos de 1,2 km; los clientes con cara, de cerca. */
export function actualizarParadas(camara: THREE.Vector3) {
  for (const p of piezas) p.o.visible = p.centro.distanceToSquared(camara) < 1200 * 1200;
  clientes?.actualizar(camara);
}
