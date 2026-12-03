/**
 * Vegetación hecha en Blender (árboles, matorral, hierba) y mobiliario de la carretera.
 * Todo con instancias: cada modelo se dibuja de una vez para cientos de copias.
 *  - Árboles: 3 niveles según la distancia (detallado, sencillo y foto plana "impostor").
 *  - Hierba: por trozos de 10 m de carretera; solo los cercanos, y se encoge al alejarse.
 */
import * as THREE from 'three';
import { binario, textura, url } from './archivos';
import { crearManchas } from './aspecto';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLSL_RUIDO, vegetacion } from './sombreado';
import { alturaFranja, ANCHO_MEDIO } from './suelo';
import { altitud as altitudCarretera } from '../recorrido/perfil';
import {
  CIRCUITO, LONGITUD, MARGEN, aleatorio, costa, ocupado, reservado, talud, taludEnPunto, distanciaMar, cercaDeCortijo, distanciaRio, hayLago, rio, alturaTerreno, cajaTramo, cercano, distanciaAproximada, fbm, lago, puntoEn, direccionEn, ruido, suave,
} from './mundo';

export interface Calidad {
  nombre: string;
  lod0: number;
  lod1: number;
  lejos: number;
  hierba: number; // densidad relativa
  radioHierba: number;
  matorral: number;
}

type Pieza = { geo: THREE.BufferGeometry; mat: string };

/** Pasa los atributos a Float32 (vienen comprimidos) y aplica la transformación del nodo. */
function aplanar(obj: THREE.Object3D): Pieza[] {
  const piezas: Pieza[] = [];
  obj.updateWorldMatrix(true, true);
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const [nombre, at] of Object.entries(m.geometry.attributes)) {
      const a = at as THREE.BufferAttribute;
      const arr = new Float32Array(a.count * a.itemSize);
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) arr[i * a.itemSize + k] = a.getComponent(i, k);
      g.setAttribute(nombre, new THREE.BufferAttribute(arr, a.itemSize));
    }
    if (m.geometry.index) g.setIndex(Array.from(m.geometry.index.array));
    g.applyMatrix4(m.matrixWorld);
    piezas.push({ geo: g, mat: (m.material as THREE.Material).name });
  });
  return piezas;
}

/** Un modelo instanciado: una InstancedMesh por material, compartiendo las posiciones. */
class Instancias {
  mallas: THREE.InstancedMesh[] = [];
  cuenta = 0;
  /**
   * Fundido de cada copia (lo lee sombreado.ts): 1 = entera; f entre 0 y 1 = solo la parte f de
   * los puntos de la trama (versión cercana que va apareciendo); -f = el resto de los puntos
   * (versión lejana que se va).
   */
  fundido: THREE.InstancedBufferAttribute;
  constructor(piezas: Pieza[], materiales: Record<string, THREE.Material>, capacidad: number, sombra: boolean, grupo: THREE.Group) {
    this.fundido = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, capacidad)).fill(1), 1);
    this.fundido.setUsage(THREE.DynamicDrawUsage);
    for (const p of piezas) {
      p.geo.setAttribute('aFundido', this.fundido);
      const im = new THREE.InstancedMesh(p.geo, materiales[p.mat] ?? materiales.defecto, Math.max(1, capacidad));
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (this.mallas.length) im.instanceMatrix = this.mallas[0].instanceMatrix;
      im.frustumCulled = false;
      im.castShadow = sombra;
      im.receiveShadow = true;
      im.count = 0;
      this.mallas.push(im);
      grupo.add(im);
    }
  }
  get datos() {
    return this.mallas[0].instanceMatrix.array as Float32Array;
  }
  /** Añade una copia (matriz y fundido). */
  poner(m: Float32Array, f = 1) {
    this.datos.set(m, this.cuenta * 16);
    (this.fundido.array as Float32Array)[this.cuenta] = f;
    this.cuenta++;
  }
  /** @param desde a partir de qué copia ha cambiado algo (lo de antes ya está en la tarjeta) */
  cerrar(desde = 0) {
    for (const m of this.mallas) m.count = this.cuenta;
    const n = this.cuenta - desde;
    this.mallas[0].instanceMatrix.clearUpdateRanges();
    this.fundido.clearUpdateRanges();
    if (n <= 0) return;
    this.mallas[0].instanceMatrix.needsUpdate = true;
    this.mallas[0].instanceMatrix.addUpdateRange(desde * 16, n * 16);
    this.fundido.needsUpdate = true;
    this.fundido.addUpdateRange(desde, n);
  }
}

interface Item {
  x: number;
  y: number;
  z: number;
  alto: number;
  v: number; // variante
  m: Float32Array; // matriz
}

/**
 * Capa de objetos con niveles de detalle por distancia y descarte de lo que no se ve.
 * En los últimos `bandas[k]` metros antes de cada cambio de nivel se dibujan las dos versiones
 * repartiéndose los píxeles (fundido): la cercana aparece poco a poco y la lejana se va.
 */
class Capa {
  private esfera = new THREE.Sphere();
  /** Celdas de 100 m con sus objetos (la vuelta completa tiene decenas de miles). */
  private celdas = new Map<number, Item[]>();
  /** Objetos cerca de la cámara (se revisan en cada actualización). */
  private cercanos: Item[] = [];
  /** Copias lejanas ya colocadas al principio de cada Instancias (no se tocan hasta reorganizar). */
  private base = new Map<Instancias, number>();
  private ultimo = new THREE.Vector3(1e9, 0, 1e9);
  private rCerca: number;
  private todas: Instancias[];
  constructor(
    private items: Item[],
    private niveles: (Instancias | null)[][], // [variante][nivel]
    private rangos: number[],
    private bandas: number[] = [],
    /**
     * Copias sin sombra de cada nivel ([variante][nivel]) para lo que queda más allá de
     * `dSombra`: el mapa de sombras solo cubre ~60 m alrededor de la vista, y dibujar en él los
     * árboles lejanos era trabajo tirado (lo nota mucho el iPad).
     */
    private sinSombra: (Instancias | null)[][] = [],
    private dSombra = Infinity,
  ) {
    for (const it of items) {
      const k = Capa.clave(it.x, it.z);
      let l = this.celdas.get(k);
      if (!l) this.celdas.set(k, (l = []));
      l.push(it);
    }
    // Más allá del penúltimo nivel solo queda el último (la foto plana): eso es "lejos"
    const penultimo = rangos.length > 1 ? rangos[rangos.length - 2] : rangos[0];
    this.rCerca = penultimo + Capa.MOVER + 1;
    this.todas = [...new Set([...niveles.flat(), ...sinSombra.flat()].filter((n): n is Instancias => !!n))];
  }

  /** Cada cuántos metros que se mueve la cámara se reorganiza qué está cerca y qué lejos. */
  static MOVER = 25;
  private static clave(x: number, z: number) {
    return Math.floor(x / 100) * 100003 + Math.floor(z / 100);
  }

  /**
   * Reparte los objetos: los lejanos van directos a su último nivel (y se quedan ahí hasta la
   * próxima vez) y los cercanos se apuntan para revisarlos en cada imagen.
   */
  private reorganizar(cam: THREE.Vector3) {
    this.ultimo.copy(cam);
    this.cercanos = [];
    for (const n of this.todas) n.cuenta = 0;
    const R = this.rangos[this.rangos.length - 1];
    const R2 = R * R;
    const c2 = this.rCerca * this.rCerca;
    const ultimo = this.rangos.length - 1;
    for (let i = Math.floor((cam.x - R) / 100); i <= Math.floor((cam.x + R) / 100); i++)
      for (let j = Math.floor((cam.z - R) / 100); j <= Math.floor((cam.z + R) / 100); j++) {
        const l = this.celdas.get(i * 100003 + j);
        if (!l) continue;
        for (const it of l) {
          const d2 = (it.x - cam.x) ** 2 + (it.z - cam.z) ** 2;
          if (d2 > R2) continue;
          if (d2 <= c2) {
            this.cercanos.push(it);
            continue;
          }
          const nv = Math.sqrt(d2) > this.dSombra && this.sinSombra[it.v] ? this.sinSombra[it.v] : this.niveles[it.v];
          nv[ultimo]?.poner(it.m);
        }
      }
    this.base.clear();
    for (const n of this.todas) this.base.set(n, n.cuenta);
  }

  actualizar(cam: THREE.Vector3, frustum: THREE.Frustum) {
    const mover = (cam.x - this.ultimo.x) ** 2 + (cam.z - this.ultimo.z) ** 2 > Capa.MOVER ** 2;
    if (mover) this.reorganizar(cam);
    for (const n of this.todas) n.cuenta = this.base.get(n) ?? 0;
    const max2 = this.rangos[this.rangos.length - 1] ** 2;
    for (const it of this.cercanos) {
      const d2 = (it.x - cam.x) ** 2 + (it.z - cam.z) ** 2;
      if (d2 > max2) continue;
      this.esfera.center.set(it.x, it.y + it.alto * 0.5, it.z);
      this.esfera.radius = it.alto * 0.65;
      // Lo que está muy cerca se dibuja aunque quede detrás (por su sombra)
      if (d2 > 30 * 30 && !frustum.intersectsSphere(this.esfera)) continue;
      let k = 0;
      while (d2 > this.rangos[k] ** 2) k++;
      const d = Math.sqrt(d2);
      const nv = d > this.dSombra && this.sinSombra[it.v] ? this.sinSombra[it.v] : this.niveles[it.v];
      const banda = this.bandas[k] ?? 0;
      const w = banda > 0 && nv[k + 1] ? (this.rangos[k] - d) / banda : 1; // parte de la cercana
      if (w >= 1) {
        nv[k]?.poner(it.m);
      } else {
        nv[k]?.poner(it.m, w);
        nv[k + 1]!.poner(it.m, -w - 0.001);
      }
    }
    for (const n of this.todas) n.cerrar(mover ? 0 : (this.base.get(n) ?? 0));
  }

  get total() {
    return this.items.length;
  }
}

function matriz(x: number, y: number, z: number, rot: number, esc: number) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot),
    new THREE.Vector3(esc, esc, esc),
  );
  return new Float32Array(m.elements);
}

/** Dos planos cruzados con las fotos del árbol hechas en Blender. */
function geometriaImpostor(lado: number, base: number, indice: number) {
  const celda = (k: number) => {
    const i = indice * 2 + k;
    return [(i % 4) / 4, Math.floor(i / 4) / 4];
  };
  const [ua, va] = celda(0);
  const [ub, vb] = celda(1);
  const L = lado / 2;
  const t = base + lado;
  const pos = [-L, base, 0, L, base, 0, L, t, 0, -L, t, 0, 0, base, L, 0, base, -L, 0, t, -L, 0, t, L];
  const q = 0.25;
  const uv = [ua, va, ua + q, va, ua + q, va + q, ua, va + q, ub, vb, ub + q, vb, ub + q, vb + q, ub, vb + q];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(24).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  return g;
}

// ---------------------------------------------------------------------------

/** Empieza a bajar modelos y texturas de la vegetación mientras se prepara lo demás (quedan guardados). */
export function adelantarVegetacion() {
  for (const n of ['arboles', 'matorral', 'hierba', 'carretera']) void modelo(n).catch(() => undefined);
  void textura('hojas_atlas', { srgb: true }).catch(() => undefined);
  void textura('corteza', { srgb: true, rep: 1 }).catch(() => undefined);
  void textura('impostores', { srgb: true, volteada: true }).catch(() => undefined);
}

/** Modelos ya descargados: al cambiar de circuito no se vuelven a bajar. */
const modelos = new Map<string, Promise<GLTF>>();
function modelo(n: string) {
  let p = modelos.get(n);
  if (!p) {
    p = binario(`optimizado/${n}.glb`).then((b) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b, ''));
    p.catch(() => modelos.delete(n)); // si falló la descarga, se podrá reintentar
    modelos.set(n, p);
  }
  return p;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let impostoresJson: Promise<any> | null = null;

/**
 * Lo que cambia la vegetación según el paisaje del circuito: dónde empieza el bosque (ruido),
 * qué especies (frondoso, chopo, pino), cuánta roca y matorral, y lo seca que está la hierba.
 */
const calPaisaje = () => ({
  colinas: { umbralBosque: 0.44, lejos: 0.9, especies: [0.88, 0.12, 0], rocas: 1, matorral: 1, seco: 0.62, cercas: true },
  // Ribera: campos abiertos de cereal; chopos junto al río y en hileras
  ribera: { umbralBosque: 0.5, lejos: 0.7, especies: [0.55, 0.45, 0], rocas: 0.6, matorral: 0.8, seco: 0.45, cercas: true },
  // Sierra: pinar casi todo, más roca y monte bajo; sin cercas de madera (como en la web)
  sierra: { umbralBosque: 0.4, lejos: 0.75, especies: [0.15, 0, 0.85], rocas: 2.6, matorral: 1.4, seco: 0.66, cercas: false },
  // Costa: pinos y árboles bajos (como olivos), menos bosque y hierba seca
  costa: { umbralBosque: 0.48, lejos: 0.75, especies: [0.5, 0, 0.5], rocas: 1.5, matorral: 1.3, seco: 0.42, cercas: true },
}[CIRCUITO.paisaje as "colinas"] ?? { umbralBosque: 1, lejos: 0, especies: [1, 0, 0], rocas: 0, matorral: 0, seco: 0.5, cercas: false });
let PAISAJE = calPaisaje();

/** Franjas de hierba a cada lado: [desde, hasta (m al centro), densidad]. Arcén de tierra (poca),
 * cuneta (mucha y alta) y pradera (bajando). */
const FRANJAS_HIERBA: [number, number, number][] = [
  [ANCHO_MEDIO + 0.25, 5.0, 0.5],
  [5.0, 8.0, 3.2],
  [8.0, 14, 2.4],
  [14, 22, 1.3],
  [22, 32, 0.6],
];
/** Matas que tiene como mucho un trozo de 10 m (los dos lados) con densidad 1. */
const MATAS_POR_TROZO = 2 * FRANJAS_HIERBA.reduce((a, [d, h, n]) => a + Math.round((h - d) * 10 * n), 0);

export class Vegetacion {
  grupo = new THREE.Group();
  private arboles!: Capa;
  private matorral!: Capa;
  private rocas!: Capa;
  private juncos!: Capa;
  private cercas!: Capa;
  /** Hierba: trozos de 10 m de carretera que se crean al acercarse y se olvidan al alejarse. */
  private hierba!: { cache: Map<number, Float32Array[]>; ins: Instancias[]; densidad: number; variantes: number };
  private frustum = new THREE.Frustum();
  private pm = new THREE.Matrix4();
  info = { arboles: 0, matorrales: 0, matasHierba: 0, rocas: 0, juncos: 0 };

  async cargar(calidad: Calidad) {
    PAISAJE = calPaisaje();
    orillas.clear();
    const [arb, mat, hb, cr, impInfo] = await Promise.all([
      modelo('arboles'),
      modelo('matorral'),
      modelo('hierba'),
      modelo('carretera'),
      (impostoresJson ??= fetch(url('optimizado/impostores.json')).then((r) => r.json())),
    ]);
    const [atlas, texCorteza, texImpostores] = await Promise.all([
      textura('hojas_atlas', { srgb: true }),
      textura('corteza', { srgb: true, rep: 1 }),
      textura('impostores', { srgb: true, volteada: true }),
    ]);
    const corteza = new THREE.MeshStandardMaterial({ map: texCorteza, vertexColors: true, roughness: 0.95, color: new THREE.Color(0.7, 0.93, 1.1) });
    const hojas = new THREE.MeshStandardMaterial({
      map: atlas, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8, color: new THREE.Color(1.45, 1.38, 1.3),
    });
    const hojasMat = hojas.clone();
    const hierba = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, color: new THREE.Color(0.58, 0.55, 0.42) });
    const pintura = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    const capta = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, emissive: 0x331100 });
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.85 });
    const impostor = new THREE.MeshBasicMaterial({
      map: texImpostores, alphaTest: 0.45, side: THREE.DoubleSide, color: new THREE.Color(1.22, 1.2, 1.12),
    });
    vegetacion(corteza, 'corteza', 0.0016);
    vegetacion(hojas, 'hojas', 0.0016);
    vegetacion(hojasMat, 'hojas', 0.012);
    vegetacion(hierba, 'hierba', 0.5);
    vegetacion(impostor, 'impostor', 0.0016);
    const mats = { corteza, hojas, hierba, pintura, captafaros: capta, defecto: corteza };

    // --- Árboles ---
    const nombres = ['frondoso_a', 'frondoso_b', 'chopo_a', 'chopo_b', 'pino_a', 'pino_b'];
    const items = this.colocarArboles(nombres, impInfo);
    const porVar = nombres.map((_, v) => items.filter((i) => i.v === v).length);
    const niveles = nombres.map((n, v) => {
      const info = impInfo[n];
      return [
        new Instancias(aplanar(arb.scene.getObjectByName(n + '_lod0')!), mats, porVar[v], true, this.grupo),
        new Instancias(aplanar(arb.scene.getObjectByName(n + '_lod1')!), mats, porVar[v], true, this.grupo),
        new Instancias([{ geo: geometriaImpostor(info.lado, info.base, info.indice), mat: 'impostor' }], { impostor }, porVar[v], false, this.grupo),
      ];
    });
    // Más allá de 75 m (fuera del mapa de sombras) el nivel sencillo va en unas copias sin sombra
    const sinSombra = nombres.map((n, v) => [
      null,
      new Instancias(aplanar(arb.scene.getObjectByName(n + '_lod1')!), mats, porVar[v], false, this.grupo),
      niveles[v][2],
    ]);
    // Fundidos: 10 m entre detallado y sencillo (1 s a 36 km/h), 12 m entre sencillo y foto plana
    this.arboles = new Capa(items, niveles, [calidad.lod0, calidad.lod1, calidad.lejos], [10, 12], sinSombra, 75);
    this.info.arboles = items.length;
    crearManchas(cajaTramo(), items);

    // --- Matorral ---
    const nm = ['matorral_a', 'matorral_b', 'matorral_c'];
    const im = this.colocarMatorral(calidad.matorral);
    const matsM = { ...mats, hojas: hojasMat };
    this.matorral = new Capa(
      im,
      nm.map((n, v) => [new Instancias(aplanar(mat.scene.getObjectByName(n)!), matsM, im.filter((i) => i.v === v).length, true, this.grupo)]),
      [Math.min(110, calidad.lod1)],
    );
    this.info.matorrales = im.length;

    // --- Hierba ---
    const nh = ['hierba_densa', 'hierba_densa_b', 'hierba_media', 'hierba_seca', 'hierba_flores'];
    // Capacidad: los trozos que caben en el radio, con el máximo de matas que puede tener uno
    const trozosVisibles = Math.ceil((calidad.radioHierba + 12) / 10) + 2;
    const capacidad = Math.ceil(trozosVisibles * MATAS_POR_TROZO * calidad.hierba);
    const insH = nh.map((n) => new Instancias(aplanar(hb.scene.getObjectByName(n)!), mats, capacidad, false, this.grupo));
    this.hierba = { cache: new Map(), ins: insH, densidad: calidad.hierba, variantes: nh.length };
    this.info.matasHierba = Math.round((LONGITUD / 10) * MATAS_POR_TROZO * calidad.hierba * 0.97);

    // --- Rocas y juncos (hechos por código) ---
    const grava = await textura('grava_color', { srgb: true, rep: 1 });
    const roca = materialRoca(grava);
    const ir = this.colocarRocas();
    const geosRoca = [geometriaRoca(3, 0.72), geometriaRoca(11, 0.5)];
    const cuantasR = (v: number) => ir.filter((i) => i.v === v).length;
    // Sombra solo de las cercanas (a más de 50 m no se nota) y nada más allá de 115 m
    this.rocas = new Capa(
      ir,
      geosRoca.map((g, v) => [new Instancias([{ geo: g, mat: 'roca' }], { roca }, cuantasR(v), true, this.grupo)]),
      [100],
      [],
      geosRoca.map((g, v) => [new Instancias([{ geo: g.clone(), mat: 'roca' }], { roca }, cuantasR(v), false, this.grupo)]),
      50,
    );
    this.info.rocas = ir.length;
    const junco = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
    vegetacion(junco, 'corteza', 0.035);
    const ij = this.colocarJuncos();
    const geoJ = geometriaJuncos();
    this.juncos = new Capa(
      ij,
      [[new Instancias([{ geo: geoJ, mat: 'junco' }], { junco }, ij.length, true, this.grupo)]],
      [170],
      [],
      [[new Instancias([{ geo: geoJ.clone(), mat: 'junco' }], { junco }, ij.length, false, this.grupo)]],
      50,
    );
    this.info.juncos = ij.length;

    // --- Cercas de madera en los prados abiertos ---
    const madera = new THREE.MeshStandardMaterial({ map: texCorteza, color: new THREE.Color(0.55, 0.5, 0.45), roughness: 0.95 });
    const ic = this.colocarCercas();
    const geoC = geometriaCerca();
    this.cercas = new Capa(
      ic,
      [[new Instancias([{ geo: geoC, mat: 'madera' }], { madera }, ic.length, true, this.grupo)]],
      [150],
      [],
      [[new Instancias([{ geo: geoC.clone(), mat: 'madera' }], { madera }, ic.length, false, this.grupo)]],
      50,
    );

    // --- Hitos y bionda ---
    this.colocarCarretera(cr.scene, { pintura, captafaros: capta, defecto: metal }, metal);
  }

  private colocarArboles(nombres: string[], impInfo: Record<string, { lado: number }>): Item[] {
    const rnd = aleatorio(42);
    const items: Item[] = [];
    const caja = cajaTramo();
    const altos = [10, 10, 17, 17, 10, 10];
    const poner = (x: number, z: number, cerca: boolean) => {
      const c = cercano(x, z);
      if (c.distancia < 9.5 || ocupado(x, z, 8)) return;
      if (c.distancia > 100 && cercaDeCortijo(x, z)) return;
      if (costa && distanciaMar(x, z) > -70) return; // ni en la playa
      if (cerca && c.distancia > 175) return;
      if (!cerca && c.distancia <= 175) return;
      const bosque = fbm(x / 210, z / 210);
      const dl = Math.hypot(x - lago.x, z - lago.z) - lago.r;
      const orilla = dl < 70;
      // Junto al río, galería de chopos
      const dr = rio ? distanciaRio(x, z, c) : Infinity;
      const ribera = dr < rio!?.ancho / 2 + 45;
      // Cerca de la carretera, el bosque más cerrado se queda en ~1 árbol cada 70 m² (con las copas
      // que tienen ya se ve tupido; más era trabajo de sobra para el iPad en los tramos de bosque)
      let p = Math.min(cerca ? 0.6 : 1, Math.max(0, (bosque - PAISAJE.umbralBosque) * 2.8) * (cerca ? 0.95 : PAISAJE.lejos)) + (cerca ? 0.06 : 0.006);
      if (orilla) p = Math.max(p, 0.35);
      if (ribera) p = Math.max(p, 0.3);
      // Entre la carretera y el lago, claros para verlo
      const dCarrLago = Math.hypot(x - lago.x, z - lago.z);
      if (c.distancia < 120 && dCarrLago < lago.r + 130 && dCarrLago > lago.r) p = Math.min(p, 0.03);
      // Junto a la carretera, alguna hilera de árboles a tramos
      if (cerca && c.distancia < 16 && ruido(c.s / 90, 3.3) > 0.62) p = Math.max(p, 0.5);
      if (rnd() > p) return;
      const y = alturaTerreno(x, z, c) + taludEnPunto(x, z, c);
      let especie: number;
      if (orilla || ribera) especie = rnd() < 0.85 ? 1 : 0;
      else if (CIRCUITO.paisaje === 'colinas' && (y > 75 || fbm(x / 400 + 9, z / 400) > 0.6)) especie = rnd() < 0.7 ? 2 : 0;
      else {
        const [f, ch] = PAISAJE.especies;
        const r = rnd();
        especie = r < f ? 0 : r < f + ch ? 1 : 2;
      }
      const v = especie * 2 + (rnd() < 0.5 ? 0 : 1);
      // En la costa, los frondosos más bajos y redondos (como olivos)
      const esc = CIRCUITO.paisaje === 'costa' && especie === 0 ? 0.55 + rnd() * 0.25 : 0.8 + rnd() * 0.45;
      items.push({ x, y: y - 0.1, z, alto: altos[v] * esc, v, m: matriz(x, y - 0.1, z, rnd() * Math.PI * 2, esc) });
    };
    // Cerca de la carretera: rejilla de 6,5 m con desplazamiento aleatorio. Lo que queda claramente
    // lejos se descarta con la distancia aproximada (la vuelta entera son ~45 km²)
    for (let x = caja.min.x; x < caja.max.x; x += 6.5)
      for (let z = caja.min.y; z < caja.max.y; z += 6.5) {
        const px = x + rnd() * 6, pz = z + rnd() * 6;
        if (distanciaAproximada(px, pz) < 215) poner(px, pz, true);
      }
    // Lejos: bosques en rejilla de 15 m
    for (let x = caja.min.x; x < caja.max.x; x += 15)
      for (let z = caja.min.y; z < caja.max.y; z += 15) {
        const px = x + rnd() * 14, pz = z + rnd() * 14;
        const d = distanciaAproximada(px, pz);
        if (d > 135 && d < MARGEN + 40) poner(px, pz, false);
      }
    void nombres;
    void impInfo;
    return items;
  }

  /**
   * Rocas: sueltas o en grupitos por las praderas junto a la carretera (más donde el ruido lo
   * pide) y a lo largo de la orilla del lago. Medio enterradas y con tamaños y formas variados.
   */
  private colocarRocas(): Item[] {
    const rnd = aleatorio(321);
    const items: Item[] = [];
    const poner = (x: number, y: number, z: number, tam: number) => {
      const v = rnd() < 0.6 ? 0 : 1;
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y - tam * 0.08, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.4, rnd() * 6.28, (rnd() - 0.5) * 0.4)),
        new THREE.Vector3(tam * (0.8 + rnd() * 0.5), tam * (0.75 + rnd() * 0.5), tam * (0.8 + rnd() * 0.5)),
      );
      items.push({ x, y, z, alto: tam * 1.6, v, m: new Float32Array(m.elements) });
    };
    const p = new THREE.Vector3();
    for (let s = 0; s < LONGITUD; s += 5)
      for (const lado of [-1, 1]) {
        // Sobre todo más allá de la hierba alta (que las taparía): de 14 a 70 m
        const lat = 14 + Math.pow(rnd(), 0.9) * 56;
        const sr = s + rnd() * 5;
        puntoEn(sr, lado * lat, p);
        if (ocupado(p.x, p.z, 6)) continue;
        const prob = (0.25 + Math.max(0, fbm(p.x / 90 + 31, p.z / 90) - 0.48) * 3) * PAISAJE.rocas;
        if (rnd() > prob) continue;
        const tam = (0.4 + Math.pow(rnd(), 1.8) * 1.5) * (CIRCUITO.paisaje === 'sierra' ? 1.35 : 1);
        poner(p.x, alturaFranja(sr, lado * lat, p), p.z, tam);
        // A veces, unas cuantas pequeñas alrededor
        const extra = tam > 0.7 ? 3 + Math.floor(rnd() * 4) : rnd() < 0.4 ? 1 + Math.floor(rnd() * 2) : 0;
        for (let k = 0; k < extra; k++) {
          const a = rnd() * 6.28;
          const d = tam * (1.2 + rnd() * 1.5);
          const x = p.x + Math.cos(a) * d;
          const z = p.z + Math.sin(a) * d;
          poner(x, alturaTerreno(x, z) + taludEnPunto(x, z), z, tam * (0.3 + rnd() * 0.35));
        }
      }
    // Orilla del río: cantos rodados en las dos orillas
    if (rio)
      for (let t = 0; t < rio.largo; t += 3)
        for (const lado of [-1, 1]) {
          if (rnd() > 0.25 + 0.35 * ruido(t / 40, lado * 3)) continue;
          const sr = rio.desde + t;
          puntoEn(sr, rio.lado * rio.distancia + lado * (rio.ancho / 2 + (rnd() - 0.3) * 4), p);
          poner(p.x, alturaTerreno(p.x, p.z), p.z, 0.25 + Math.pow(rnd(), 2) * 0.9);
        }
    // Orilla del lago (por donde el terreno corta el agua)
    if (hayLago) for (let a = 0; a < Math.PI * 2; a += 1.6 / lago.r) {
      if (rnd() > 0.3 + 0.4 * ruido(a * 9, 2.0)) continue;
      const r = radioOrilla(a) + (rnd() - 0.4) * 5;
      const x = lago.x + Math.cos(a) * r;
      const z = lago.z + Math.sin(a) * r;
      poner(x, alturaTerreno(x, z), z, 0.3 + Math.pow(rnd(), 2) * 1.2);
    }
    return items;
  }

  /**
   * Cercas de madera (poste y dos travesaños cada 3 m) a 11 m de la carretera, en los tramos de
   * prado abierto (donde no hay bosque) de al menos ~60 m.
   */
  private colocarCercas(): Item[] {
    const items: Item[] = [];
    const LARGO = 3;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    if (!PAISAJE.cercas) return items;
    for (const lado of [-1, 1]) {
      const lat = lado * 11.5;
      let tramo: Item[] = [];
      const cerrar = () => {
        if (tramo.length >= 20) items.push(...tramo);
        tramo = [];
      };
      for (let s = 0; s < LONGITUD; s += LARGO) {
        puntoEn(s, lat, p);
        puntoEn(s + LARGO, lat, q);
        const abierto =
          fbm(p.x / 210, p.z / 210) < 0.42 && ruido(s / 400, lado * 7.7) > 0.45 && !ocupado(p.x, p.z, 40) && Math.abs(s) > 120 && LONGITUD - s > 120;
        if (!abierto || talud(s, lat) > 0.1 || cercano(p.x, p.z).distancia < 10.5) {
          cerrar();
          continue;
        }
        const y = alturaFranja(s, lat, p);
        const y2 = alturaFranja(s + LARGO, lat, q);
        const dx = q.x - p.x;
        const dz = q.z - p.z;
        const l = Math.hypot(dx, dz);
        // El modelo va de x = 0 a x = 3; se gira, se estira al largo real y se inclina con la cuesta
        const m = new THREE.Matrix4().makeBasis(
          new THREE.Vector3(dx / LARGO, (y2 - y) / LARGO, dz / LARGO),
          new THREE.Vector3(0, 1, 0),
          new THREE.Vector3(-dz / l, 0, dx / l),
        );
        m.setPosition(p.x, y - 0.05, p.z);
        tramo.push({ x: p.x, y, z: p.z, alto: 3, v: 0, m: new Float32Array(m.elements) });
      }
      cerrar();
    }
    return items;
  }

  /** Juncos y eneas a manchas por la orilla del lago, dentro del agua y en el barro. */
  private colocarJuncos(): Item[] {
    const rnd = aleatorio(555);
    const items: Item[] = [];
    // Río: manchas de juncos en las dos orillas, con el pie en el agua
    if (rio)
      for (let t = 0; t < rio.largo; t += 1.4)
        for (const lado of [-1, 1]) {
          if (ruido(t / 25, lado * 5.5) < 0.42 || rnd() > 0.8) continue;
          const sr = rio.desde + t;
          const p = puntoEn(sr, rio.lado * rio.distancia + lado * (rio.ancho / 2 - 1.5 + rnd() * 3));
          const y = Math.max(alturaTerreno(p.x, p.z), rio.nivel - 0.9);
          const esc = 0.75 + rnd() * 0.5;
          items.push({ x: p.x, y, z: p.z, alto: 2.2 * esc, v: 0, m: matriz(p.x, y - 0.05, p.z, rnd() * 6.28, esc) });
        }
    if (hayLago) for (let a = 0; a < Math.PI * 2; a += 0.9 / lago.r)
      for (let fila = 0; fila < 4; fila++) {
        if (ruido(a * 7 + fila * 0.3, 5.0) < 0.36 || rnd() > 0.85) continue;
        const r = radioOrilla(a) - 3.4 + fila * 1.3 + (rnd() - 0.5) * 1.2;
        const x = lago.x + Math.cos(a) * r;
        const z = lago.z + Math.sin(a) * r;
        const y = Math.max(alturaTerreno(x, z), lago.nivel - 0.9);
        const esc = 0.75 + rnd() * 0.5;
        items.push({ x, y, z, alto: 2.2 * esc, v: 0, m: matriz(x, y - 0.05, z, rnd() * 6.28, esc) });
      }
    return items;
  }

  private colocarMatorral(densidad: number): Item[] {
    const rnd = aleatorio(7);
    const items: Item[] = [];
    for (let s = 0; s < LONGITUD; s += 1.7) {
      for (const lado of [-1, 1]) {
        const lat = 6.5 + Math.pow(rnd(), 1.6) * 70;
        const p = puntoEn(s + rnd() * 3, lado * lat);
        if (ocupado(p.x, p.z, 5)) continue;
        const prob = (0.25 + Math.max(0, fbm(p.x / 60, p.z / 60) - 0.45) * 3) * densidad * PAISAJE.matorral;
        if (rnd() > prob) continue;
        const y = lat < 70 ? alturaFranja(s, lado * lat, p) : alturaTerreno(p.x, p.z);
        const v = Math.floor(rnd() * 3);
        const esc = 0.7 + rnd() * 0.7;
        items.push({ x: p.x, y: y - 0.05, z: p.z, alto: 1.6 * esc, v, m: matriz(p.x, y - 0.05, p.z, rnd() * 6.28, esc) });
      }
    }
    return items;
  }

  /**
   * Matas de hierba de un trozo de 10 m de carretera: [variante] = matrices seguidas.
   * Cada trozo tiene su propia semilla, así sale igual cada vez que se vuelve a crear.
   */
  private trozoHierba(i: number) {
    const h = this.hierba;
    const n = Math.round(LONGITUD / 10);
    const im = ((i % n) + n) % n;
    let t = h.cache.get(im);
    if (t) return t;
    const rnd = aleatorio(99 + im * 7919);
    const p = new THREE.Vector3();
    const s0 = im * 10;
    const listas: number[][] = Array.from({ length: h.variantes }, () => []);
    for (const lado of [-1, 1]) {
      for (const [a, b, d] of FRANJAS_HIERBA) {
        const cuantas = Math.round((b - a) * 10 * d * h.densidad);
        for (let k = 0; k < cuantas; k++) {
          const s = s0 + rnd() * 10;
          const lat = a + rnd() * (b - a);
          puntoEn(s, lado * lat, p);
          if (ocupado(p.x, p.z, 4)) continue;
          const y = alturaFranja(s, lado * lat, p) - 0.03;
          const flores = fbm(p.x / 9, p.z / 9);
          const seco = fbm(p.x / 25 + 40, p.z / 25);
          const r = rnd();
          let v = r < 0.45 ? 0 : r < 0.85 ? 1 : 2;
          if (seco > PAISAJE.seco && rnd() < 0.6) v = 3;
          if (flores > 0.6 && lat > 5.5 && rnd() < 0.45) v = 4;
          const cuneta = lat > 5 && lat < 8 ? 1.3 : 1;
          const esc = (0.75 + rnd() * 0.6) * cuneta;
          const m = matriz(p.x, y, p.z, rnd() * 6.28, esc);
          for (const x of m) listas[v].push(x);
        }
      }
    }
    t = listas.map((l) => new Float32Array(l));
    h.cache.set(im, t);
    // Se olvidan los trozos que quedan lejos (la vuelta entera serían más de un millón de matas)
    if (h.cache.size > 80)
      for (const k of h.cache.keys()) {
        const dk = Math.min(Math.abs(k - im), n - Math.abs(k - im));
        if (dk > 30) h.cache.delete(k);
      }
    return t;
  }

  private colocarCarretera(escena: THREE.Object3D, mats: Record<string, THREE.Material>, metal: THREE.Material) {
    const hitos: Float32Array[] = [];
    const km: Float32Array[] = [];
    const biondas: Float32Array[] = [];
    const d = new THREE.Vector3();
    const p = new THREE.Vector3();
    // Hitos de arista cada 50 m a los dos lados, mirando al que llega
    for (let s = 0; s < LONGITUD; s += 50)
      for (const lado of [-1, 1]) {
        const ss = s + (lado > 0 ? 0 : 25);
        puntoEn(ss, lado * 4.7, p);
        if (reservado(p.x, p.z)) continue; // delante de una parada o en la boca de un ramal
        direccionEn(ss, d);
        const rot = Math.atan2(-d.x, -d.z) + (lado > 0 ? 0 : Math.PI);
        hitos.push(matriz(p.x, alturaFranja(ss, lado * 4.7, p) - 0.05, p.z, rot, 1));
      }
    for (let s = 1000; s < LONGITUD; s += 1000) {
      puntoEn(s, 5.1, p);
      direccionEn(s, d);
      km.push(matriz(p.x, alturaFranja(s, 5.1, p) - 0.05, p.z, Math.atan2(-d.x, -d.z) + Math.PI / 2, 1));
    }
    // Bionda: del lado del lago donde la orilla queda cerca y, en todos los circuitos, donde el
    // terreno cae a un lado (bajadas de la sierra, acantilados de la costa, el río)
    const tramos: [number, number, number][] = []; // desde, hasta, lado
    if (hayLago) {
      const sl = CIRCUITO.lago!.s;
      const pc = puntoEn(sl, 0);
      const dr = puntoEn(sl, 1).sub(pc);
      tramos.push([sl - 320, sl + 340, (lago.x - pc.x) * dr.x + (lago.z - pc.z) * dr.z > 0 ? 1 : -1]);
    }
    for (const lado of [-1, 1]) {
      let ini = -1;
      for (let s = 0; s <= LONGITUD; s += 8) {
        const pa = puntoEn(s, lado * 15);
        const cae = s < LONGITUD && altitudCarretera(s) - alturaTerreno(pa.x, pa.z) > 2.8 && !(hayLago && Math.abs(s - CIRCUITO.lago!.s) < 400);
        if (cae && ini < 0) ini = s;
        if (!cae && ini >= 0) {
          if (s - ini >= 48) tramos.push([ini - 12, s + 12, lado]);
          ini = -1;
        }
      }
    }
    for (const [desde, hasta, ladoLago] of tramos) for (let s = desde; s < hasta; s += 4) {
      const der = puntoEn(s, 1).sub(puntoEn(s, 0));
      puntoEn(s, ladoLago * 4.9, p);
      const q = puntoEn(s + 4, ladoLago * 4.9);
      if (reservado(p.x, p.z) || reservado(q.x, q.z)) continue; // se corta para entrar a la parada o al ramal
      const rot = Math.atan2(-(q.z - p.z), q.x - p.x);
      // El modelo mira a +Z local hacia la carretera; si queda al revés se gira y se empieza en el otro extremo
      const n = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
      const haciaCarretera = n.x * der.x + n.z * der.z;
      const ok = haciaCarretera * -ladoLago > 0;
      const o = ok ? p : q;
      biondas.push(matriz(o.x, alturaFranja(s, ladoLago * 4.9, o) - 0.05, o.z, ok ? rot : rot + Math.PI, 1));
    }
    const fijo = (nombre: string, lista: Float32Array[], m: Record<string, THREE.Material>) => {
      const ins = new Instancias(aplanar(escena.getObjectByName(nombre)!), m, lista.length, true, this.grupo);
      lista.forEach((x, i) => ins.datos.set(x, i * 16));
      ins.cuenta = lista.length;
      ins.cerrar();
    };
    fijo('hito_arista', hitos, mats);
    fijo('hito_km', km, mats);
    fijo('bionda', biondas, { pintura: metal, defecto: metal });
  }

  actualizar(camara: THREE.Camera, sCamara: number, calidad: Calidad) {
    this.pm.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.pm);
    const c = camara.position;
    this.arboles.actualizar(c, this.frustum);
    this.matorral.actualizar(c, this.frustum);
    this.rocas.actualizar(c, this.frustum);
    this.juncos.actualizar(c, this.frustum);
    this.cercas.actualizar(c, this.frustum);
    // Hierba: trozos desde 12 m detrás hasta el radio por delante
    const h = this.hierba;
    for (const ins of h.ins) ins.cuenta = 0;
    const i0 = Math.floor((sCamara - 12) / 10);
    const i1 = Math.floor((sCamara + calidad.radioHierba) / 10);
    for (let i = i0; i <= i1; i++)
      this.trozoHierba(i).forEach((arr, v) => {
        const ins = h.ins[v];
        const cabe = Math.min(arr.length / 16, ins.mallas[0].instanceMatrix.count - ins.cuenta);
        if (cabe <= 0) return;
        ins.datos.set(cabe * 16 === arr.length ? arr : arr.subarray(0, cabe * 16), ins.cuenta * 16);
        ins.cuenta += cabe;
      });
    for (const ins of h.ins) ins.cerrar();
    void suave;
  }
}

/** Distancia del centro del lago a la que el terreno sale del agua, en la dirección `a`. */
const orillas = new Map<number, number>();
function radioOrilla(a: number) {
  const k = Math.round(a * 200);
  let r = orillas.get(k);
  if (r !== undefined) return r;
  let lo = lago.r - 25;
  let hi = lago.r + 90;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    if (alturaTerreno(lago.x + Math.cos(a) * m, lago.z + Math.sin(a) * m) < lago.nivel) lo = m;
    else hi = m;
  }
  orillas.set(k, (r = (lo + hi) / 2));
  return r;
}

/**
 * Roca: esfera de 180 triángulos deformada con ruido, aplastada y con la base plana.
 * Color por vértice: gris piedra, algo de liquen arriba y más oscura abajo.
 */
function geometriaRoca(semilla: number, alto: number) {
  let g: THREE.BufferGeometry = new THREE.IcosahedronGeometry(1, 2);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const rnd = aleatorio(semilla);
  const fases = Array.from({ length: 9 }, () => rnd() * 6.28);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const n =
      0.16 * Math.sin(v.x * 2.1 + fases[0]) * Math.sin(v.z * 1.9 + fases[1]) +
      0.1 * Math.sin(v.y * 3.7 + v.x * 2.3 + fases[2]) +
      0.06 * Math.sin(v.z * 6.1 + fases[3]) * Math.cos(v.x * 5.3 + fases[4]) +
      0.035 * Math.sin(v.x * 11 + v.y * 9 + fases[5]);
    // Caras algo planas (como una piedra partida): se redondea hacia un poliedro
    let r = 1 + n;
    const facet = Math.abs(Math.sin(v.x * 2.6 + fases[6]) * Math.sin(v.y * 2.4 + fases[7]) * Math.sin(v.z * 2.2 + fases[8]));
    r *= 1 - 0.07 * facet;
    v.multiplyScalar(r);
    v.y *= alto;
    if (v.y < -0.12) v.y = -0.12 + (v.y + 0.12) * 0.15; // base plana (va enterrada)
    pos.setXYZ(i, v.x, v.y, v.z);
    const arriba = THREE.MathUtils.clamp(v.y / alto, -1, 1);
    const g0 = 0.11 + 0.025 * Math.sin(v.x * 7 + v.z * 5) + 0.03 * n; // (lineal: ~gris medio en pantalla)
    const liquen = Math.max(0, arriba - 0.3) * 1.1 * (0.5 + 0.5 * Math.sin(v.x * 4 + fases[3]));
    const osc = 0.75 + 0.25 * THREE.MathUtils.smoothstep(arriba, -0.6, 0.2);
    col.set([(g0 + 0.006 - liquen * 0.03) * osc, (g0 + 0.004 + liquen * 0.025) * osc, (g0 - 0.004 - liquen * 0.05) * osc], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/**
 * Material de roca: color por vértice con la textura de grava pegada desde los tres ejes
 * (en coordenadas de la propia roca, así cada copia la lleva consigo) para darle grano.
 */
function materialRoca(grava: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tGrano = { value: grava };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal; varying vec3 vNLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position * 1.7; vNLocal = abs(normal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tGrano; varying vec3 vLocal; varying vec3 vNLocal;\n' + GLSL_RUIDO)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec3 w = pow(vNLocal, vec3(4.0));
  w /= (w.x + w.y + w.z);
  vec3 t = texture2D(tGrano, vLocal.yz).rgb * w.x + texture2D(tGrano, vLocal.xz).rgb * w.y + texture2D(tGrano, vLocal.xy).rgb * w.z;
  float l = dot(t, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb *= 0.3 + l * 1.7;
}`,
      );
  };
  m.customProgramCacheKey = () => 'roca';
  return m;
}

/**
 * Mata de juncos (hojas largas y finas que se abren un poco) con alguna enea (la "salchicha"
 * marrón). Unos 110 triángulos; colores por vértice de verde oscuro abajo a verde pajizo arriba.
 */
function geometriaJuncos() {
  const rnd = aleatorio(77);
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const hoja = (ang: number, alto: number, abre: number, ancho: number, cx: number, cz: number) => {
    const b = pos.length / 3;
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    const SEG = 3;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      const y = alto * t;
      const fuera = abre * t * t;
      const w = ancho * (1 - t * 0.85);
      const x = cx + dx * fuera;
      const z = cz + dz * fuera;
      // Las dos orillas de la hoja, perpendiculares a la dirección en que se abre
      pos.push(x - dz * w, y, z + dx * w, x + dz * w, y, z - dx * w);
      const ny = 0.75;
      nor.push(dx * 0.6, ny, dz * 0.6, dx * 0.6, ny, dz * 0.6);
      const c = [0.07 + 0.12 * t, 0.13 + 0.1 * t, 0.03 + 0.03 * t];
      col.push(...c, ...c);
    }
    for (let i = 0; i < SEG; i++) {
      const a = b + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  for (let k = 0; k < 30; k++) {
    const ang = rnd() * 6.28;
    const r = rnd() * 0.45;
    hoja(ang, 0.9 + rnd() * 1.2, 0.2 + rnd() * 0.6, 0.026 + rnd() * 0.016, Math.cos(ang) * r, Math.sin(ang) * r);
  }
  // Eneas: tallo fino y una cabeza marrón (prisma de 6 caras)
  for (let k = 0; k < 3; k++) {
    const cx = (rnd() - 0.5) * 0.4;
    const cz = (rnd() - 0.5) * 0.4;
    const alto = 1.7 + rnd() * 0.5;
    hoja(rnd() * 6.28, alto, 0.05, 0.008, cx, cz);
    const b = pos.length / 3;
    const R = 0.028;
    for (const y of [alto - 0.05, alto + 0.17])
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        pos.push(cx + Math.cos(a) * R, y, cz + Math.sin(a) * R);
        nor.push(Math.cos(a), 0.3, Math.sin(a));
        col.push(0.16, 0.08, 0.035);
      }
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      idx.push(b + i, b + j, b + 6 + i, b + j, b + 6 + j, b + 6 + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** Un tramo de cerca: poste en x = 0 y dos travesaños hasta x = 3 (algo torcidos, de madera vieja). */
function geometriaCerca() {
  const geos = [
    new THREE.BoxGeometry(0.12, 1.25, 0.12).translate(0, 0.52, 0),
    new THREE.BoxGeometry(3.04, 0.09, 0.05).rotateZ(0.012).translate(1.5, 0.5, 0.07),
    new THREE.BoxGeometry(3.04, 0.09, 0.05).rotateZ(-0.008).translate(1.5, 0.95, 0.07),
  ];
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (const g of geos) {
    const b = pos.length / 3;
    pos.push(...(g.getAttribute('position').array as Float32Array));
    nor.push(...(g.getAttribute('normal').array as Float32Array));
    // La corteza en vertical, con la veta a lo largo de cada pieza
    const u = g.getAttribute('uv').array as Float32Array;
    for (let i = 0; i < u.length; i += 2) uv.push(u[i] * 0.3, u[i + 1] * 1.5);
    for (const i of g.index!.array) idx.push(b + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
