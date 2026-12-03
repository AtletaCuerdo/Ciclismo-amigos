/**
 * Caché de las mallas generadas por código (cuadro, cockpit, casco) en IndexedDB.
 *
 * Generarlas cuesta un par de segundos la primera vez; después se guardan en el navegador y
 * en las visitas siguientes se leen al instante. Si IndexedDB no está disponible (modo privado,
 * datos bloqueados) todo funciona igual, solo que se generan cada vez.
 *
 * Hay que subir VERSION cuando cambie cómo se generan las mallas.
 */
import * as THREE from 'three';
import { MeshoptSimplifier } from 'meshoptimizer';
import { factorDetalleAhora } from './sdf';

const VERSION = 5; // 5: mallas simplificadas (Taller 3D)
// Almacén propio: el de los gráficos clásicos (recorrido/cacheMallas.ts, VERSION 4) borra las versiones que no son la suya
const BD = 'ciclismo-mallas-nuevo';
const ALMACEN = 'mallas';

interface Datos {
  pos: Float32Array;
  nor: Float32Array;
  zona: Float32Array | null;
  idx: Uint32Array;
}

const memoria = new Map<string, Datos>();
let listo = false;
let promesa: Promise<void> | null = null;

function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const pet = indexedDB.open(BD, 1);
    pet.onupgradeneeded = () => pet.result.createObjectStore(ALMACEN);
    pet.onsuccess = () => resolver(pet.result);
    pet.onerror = () => rechazar(pet.error);
  });
}

/** Lee las mallas guardadas (y borra las de versiones anteriores). Nunca falla. */
export function precargarMallas(): Promise<void> {
  if (!promesa) {
    promesa = (async () => {
      await MeshoptSimplifier.ready.catch(() => undefined);
      try {
        const bd = await abrir();
        await new Promise<void>((resolver) => {
          const tx = bd.transaction(ALMACEN, 'readwrite');
          const almacen = tx.objectStore(ALMACEN);
          const cursor = almacen.openCursor();
          cursor.onsuccess = () => {
            const c = cursor.result;
            if (!c) return;
            const clave = String(c.key);
            if (clave.endsWith(`|v${VERSION}`)) memoria.set(clave, c.value as Datos);
            else c.delete();
            c.continue();
          };
          tx.oncomplete = () => resolver();
          tx.onerror = () => resolver();
          tx.onabort = () => resolver();
        });
        bd.close();
      } catch {
        // Sin IndexedDB: se generan cada vez
      }
      listo = true;
    })();
  }
  return promesa;
}

export function mallasListas() {
  return listo;
}

function guardar(clave: string, datos: Datos) {
  abrir()
    .then((bd) => {
      const tx = bd.transaction(ALMACEN, 'readwrite');
      tx.objectStore(ALMACEN).put(datos, clave);
      tx.oncomplete = () => bd.close();
      tx.onerror = () => bd.close();
    })
    .catch(() => undefined);
}

/**
 * Simplifica la malla de campos de distancia (sale con muchísimos triángulos casi planos): quita
 * los que sobran sin desviarse más de 1,2 mm de la forma, respetando normales y zonas de color.
 * Taller 3D: un cuadro pasaba de ~120.000 a unos pocos miles de triángulos; imprescindible para
 * llevar varios ciclistas en el iPad.
 */
function simplificar(d: Datos, fino = false): Datos {
  if (!MeshoptSimplifier.supported) return d;
  try {
    const n = d.pos.length / 3;
    const ca = d.zona ? 7 : 3;
    const attr = new Float32Array(n * ca);
    for (let i = 0; i < n; i++) {
      attr.set(d.nor.subarray(i * 3, i * 3 + 3), i * ca);
      if (d.zona) attr.set(d.zona.subarray(i * 4, i * 4 + 4), i * ca + 3);
    }
    const pesos = d.zona ? [0.4, 0.4, 0.4, 1, 1, 1, 1] : [0.4, 0.4, 0.4];
    const [idx] = MeshoptSimplifier.simplifyWithAttributes(
      d.idx, d.pos, 3, attr, ca, pesos, null, Math.floor((d.idx.length * (fino ? 0.12 : 0.03)) / 3) * 3, fino ? 0.00025 : 0.0012, ['ErrorAbsolute'],
    );
    // Quita los vértices que ya no se usan
    const nuevo = new Int32Array(n).fill(-1);
    let m = 0;
    for (const v of idx) if (nuevo[v] < 0) nuevo[v] = m++;
    const pos = new Float32Array(m * 3);
    const nor = new Float32Array(m * 3);
    const zona = d.zona ? new Float32Array(m * 4) : null;
    for (let i = 0; i < n; i++) {
      const j = nuevo[i];
      if (j < 0) continue;
      pos.set(d.pos.subarray(i * 3, i * 3 + 3), j * 3);
      nor.set(d.nor.subarray(i * 3, i * 3 + 3), j * 3);
      if (zona && d.zona) zona.set(d.zona.subarray(i * 4, i * 4 + 4), j * 4);
    }
    const out = new Uint32Array(idx.length);
    for (let i = 0; i < idx.length; i++) out[i] = nuevo[idx[i]];
    return { pos, nor, zona, idx: out };
  } catch (e) {
    console.warn('No se pudo simplificar una malla', e);
    return d;
  }
}

function aGeometria(d: Datos) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
  if (d.zona) g.setAttribute('zona', new THREE.BufferAttribute(d.zona, 4));
  g.setIndex(new THREE.BufferAttribute(d.idx, 1));
  g.computeBoundingSphere();
  return g;
}

/** Devuelve la malla guardada con esa clave o la genera (y la guarda para la próxima vez). */
export function mallaGuardada(clave: string, generar: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const f = factorDetalleAhora();
  const k = `${clave}${f !== 1 ? `|lejos${f}` : ''}|v${VERSION}`;
  const guardada = memoria.get(k);
  if (guardada) return aGeometria(guardada);
  const g = generar();
  const zona = g.getAttribute('zona') as THREE.BufferAttribute | undefined;
  const datos: Datos = simplificar({
    pos: new Float32Array((g.getAttribute('position') as THREE.BufferAttribute).array),
    nor: new Float32Array((g.getAttribute('normal') as THREE.BufferAttribute).array),
    zona: zona ? new Float32Array(zona.array) : null,
    idx: new Uint32Array(g.getIndex()!.array),
  }, f < 1); // en el vestuario (detalle fino) se simplifica mucho menos
  memoria.set(k, datos);
  guardar(k, datos);
  g.dispose();
  return aGeometria(datos);
}
