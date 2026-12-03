/**
 * Versiones ligeras de un ciclista para grupos grandes (Taller 3D, 30-11):
 *  - `simplificada`: la misma malla con menos triángulos (comparte vértices; sirve también para el
 *    cuerpo con esqueleto). Se calcula una vez por malla y la comparten todos los ciclistas.
 *  - `biciLejana`: toda la bici en UNA malla con los colores puestos por vértice (de ~18 dibujos a 1).
 *    De lejos no se nota que las ruedas no giran.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier } from 'meshoptimizer';

function posiciones(P: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  const r = new Float32Array(P.count * 3);
  for (let i = 0, k = 0; i < P.count; i++) (r[k++] = P.getX(i)), (r[k++] = P.getY(i)), (r[k++] = P.getZ(i));
  return r;
}

/** Une los vértices que están en el mismo sitio (0,1 mm). Como mergeVertices de three, pero unas 10 veces más rápido. */
function soldar(g: THREE.BufferGeometry) {
  const P = g.getAttribute('position').array as Float32Array;
  const n = P.length / 3;
  let tam = 16;
  while (tam < n * 2) tam *= 2;
  const tabla = new Int32Array(tam).fill(-1);
  const remap = new Uint32Array(n);
  const sal = new Float32Array(P.length);
  const q = new Int32Array(P.length);
  let m = 0;
  for (let i = 0; i < n; i++) {
    const x = Math.round(P[i * 3] * 1e4), y = Math.round(P[i * 3 + 1] * 1e4), z = Math.round(P[i * 3 + 2] * 1e4);
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & (tam - 1);
    for (;;) {
      const j = tabla[h];
      if (j < 0) {
        tabla[h] = m;
        q[m * 3] = x; q[m * 3 + 1] = y; q[m * 3 + 2] = z;
        sal[m * 3] = P[i * 3]; sal[m * 3 + 1] = P[i * 3 + 1]; sal[m * 3 + 2] = P[i * 3 + 2];
        remap[i] = m++;
        break;
      }
      if (q[j * 3] === x && q[j * 3 + 1] === y && q[j * 3 + 2] === z) {
        remap[i] = j;
        break;
      }
      h = (h + 1) & (tam - 1);
    }
  }
  const idx = g.index ? Uint32Array.from(g.index.array, (i) => remap[i]) : remap;
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(sal.slice(0, m * 3), 3));
  const C = g.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (C) {
    const c = new Float32Array(m * 3);
    for (let i = n - 1; i >= 0; i--) for (let k = 0; k < 3; k++) c[remap[i] * 3 + k] = C.array[i * 3 + k];
    r.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  r.setIndex(new THREE.BufferAttribute(idx, 1));
  return r;
}

const cache = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();

/** La malla con ~`parte` (0-1) de sus triángulos. Si no se puede, la original. */
export function simplificada(g: THREE.BufferGeometry, parte: number): THREE.BufferGeometry {
  let por = cache.get(g);
  if (!por) cache.set(g, (por = new Map()));
  let r = por.get(parte);
  if (r) return r;
  r = g;
  const P = g.getAttribute('position');
  if (g.index && P instanceof THREE.BufferAttribute && g.index.count > 900 && !g.groups.length) {
    const pos = P.array instanceof Float32Array && P.itemSize === 3 ? P.array : posiciones(P);
    const [idx] = MeshoptSimplifier.simplify(new Uint32Array(g.index.array), pos, 3, Math.floor((g.index.count * parte) / 3) * 3, 0.05);
    if (idx.length > 0 && idx.length < g.index.count) {
      r = new THREE.BufferGeometry();
      for (const [n, a] of Object.entries(g.attributes)) r.setAttribute(n, a);
      r.setIndex(new THREE.BufferAttribute(idx, 1));
      r.boundingSphere = g.boundingSphere;
      r.boundingBox = g.boundingBox;
    }
  }
  por.set(parte, r);
  return r;
}

const matLejana = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.1 });
// Aparte para las mallas con esqueleto: si un material se usa con y sin esqueleto, three vuelve a buscar su
// programa en cada cambio (~0,15 ms por dibujo: era la mitad del coste de los grupos grandes)
const matLejanaHuesos = matLejana.clone();

/**
 * Casco, gafas, zapatillas… (piezas rígidas colgadas de huesos) en UNA malla con el esqueleto del cuerpo:
 * cada vértice sigue a su hueso. De ~7 dibujos por ciclista a 1. Geometría en caché por `clave`.
 */
const accesorios = new Map<string, THREE.BufferGeometry | null>();
export function unirAccesorios(clave: string, piezas: THREE.Mesh[], cuerpo: THREE.SkinnedMesh, parte: number, color: (m: THREE.Mesh) => THREE.Color): THREE.SkinnedMesh | null {
  let g = accesorios.get(clave);
  if (g === undefined) {
    const geos: THREE.BufferGeometry[] = [];
    for (const p of piezas) {
      let h: THREE.Object3D | null = p.parent;
      while (h && cuerpo.skeleton.bones.indexOf(h as THREE.Bone) < 0) h = h.parent;
      if (!h) continue;
      const n = cuerpo.skeleton.bones.indexOf(h as THREE.Bone);
      const q = ligera(p.geometry, parte, color(p), p.material && (p.material as THREE.Material).userData?.uniformes?.uPintura2?.value);
      if (!q) continue;
      // Del sitio de la pieza a las coordenadas de reposo del cuerpo
      const m = cuerpo.bindMatrix.clone().invert().multiply(cuerpo.skeleton.boneInverses[n].clone().invert()).multiply(h.matrixWorld.clone().invert()).multiply(p.matrixWorld);
      q.applyMatrix4(m);
      const c = q.getAttribute('position').count;
      q.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Array.from({ length: c * 4 }, (_, i) => (i % 4 ? 0 : n)), 4));
      q.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: c * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
      geos.push(q);
    }
    g = geos.length ? mergeGeometries(geos) : null;
    accesorios.set(clave, g);
  }
  if (!g) return null;
  const s = new THREE.SkinnedMesh(g, matLejanaHuesos);
  s.bind(cuerpo.skeleton, cuerpo.bindMatrix);
  s.frustumCulled = false;
  s.visible = false;
  s.name = 'bici-lejana';
  return s;
}

/** La pieza con menos triángulos, de un color y sin costuras. Null si es diminuta. */
const CARBONO = new THREE.Color(0.04, 0.04, 0.04), GOMA = new THREE.Color(0.03, 0.03, 0.03), METAL = new THREE.Color(0.6, 0.6, 0.6);
function ligera(o: THREE.BufferGeometry, parte: number, c: THREE.Color, c2?: THREE.Color) {
  const P = o.getAttribute('position');
  let g = new THREE.BufferGeometry();
  // Solo posiciones, con los vértices soldados: si no, las costuras impiden quitar triángulos
  g.setAttribute('position', new THREE.BufferAttribute(posiciones(P), 3));
  if (o.index) g.setIndex(o.index.clone());
  // Color de cada vértice: en el cuadro, el de su zona (pintura, detalles, carbono, goma o metal)
  const col = new Float32Array(P.count * 3);
  const Z = o.getAttribute('zona');
  for (let i = 0; i < P.count; i++) {
    let x = c;
    if (Z && c2) {
      const z = [Z.getX(i), Z.getY(i), Z.getZ(i), Z.getW(i)];
      const base = 1 - Math.min(1, z[0] + z[1] + z[2] + z[3]);
      const k = z.indexOf(Math.max(...z));
      if (z[k] > base) x = [c2, CARBONO, GOMA, METAL][k];
    }
    col[i * 3] = x.r;
    col[i * 3 + 1] = x.g;
    col[i * 3 + 2] = x.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g = soldar(g);
  g.computeBoundingSphere();
  if (g.boundingSphere!.radius < 0.03) return null; // tornillería: ni se ve
  const n = g.index!.count;
  const meta = Math.max(90, Math.floor((n * parte) / 3) * 3);
  if (n > meta) {
    const [idx] = MeshoptSimplifier.simplify(new Uint32Array(g.index!.array), g.getAttribute('position').array as Float32Array, 3, meta, 1);
    if (idx.length >= 12) g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  g = g.toNonIndexed();
  g.deleteAttribute('normal');
  g = soldar(g);
  g.computeVertexNormals();
  return g;
}

/** Une las piezas rígidas de la bici (en coordenadas de `padre`), con su color, en una sola malla. */
export function biciLejana(piezas: THREE.Mesh[], padre: THREE.Object3D, parte: number, color: (m: THREE.Mesh) => THREE.Color, pintura: THREE.Color, pintura2: THREE.Color): THREE.Mesh | null {
  const inv = padre.matrixWorld.clone().invert();
  const geos: THREE.BufferGeometry[] = [];
  for (const p of piezas) {
    const c = color(p);
    const g = ligera(p.geometry, parte, c, c === pintura ? pintura2 : undefined);
    if (!g) continue;
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, p.matrixWorld));
    geos.push(g);
  }
  if (!geos.length) return null;
  const malla = new THREE.Mesh(mergeGeometries(geos)!, matLejana);
  malla.visible = false;
  malla.name = 'bici-lejana';
  return malla;
}
