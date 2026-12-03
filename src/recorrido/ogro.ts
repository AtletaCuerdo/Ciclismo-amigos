/**
 * Gráficos clásicos: copia de src/mundo3d/ciclista/ogro.ts (si cambias una, cambia la otra).
 * Cherk, el ogro: el ciclista humano (hombre) con piel verde musgo, cuerpo más grueso y rasgos de ogro
 * hechos por código: nariz gorda, orejas puntiagudas hacia atrás y dos colmillos. Diseño propio (no es
 * ningún personaje de película). Lleva cualquier equipación, casco, zapatillas y bici del vestuario.
 *
 * Los rasgos son piezas rígidas colgadas del hueso de la cabeza, construidas en coordenadas de reposo
 * del modelo (mira a +Z, arriba +Y), igual que el casco (ver `EquipoCabeza`).
 */
import * as THREE from 'three';
import type { MedidasCabeza } from './equipamiento';

import { NOMBRE_OGRO, PIEL_OGRO } from './avatar';
export { NOMBRE_OGRO, PIEL_OGRO };

/** Grosor del tronco (lados, delante-detrás) respecto al modelo: barriga de ogro. */
export const BARRIGA = { x: 1.16, z: 1.22 };

/** Color de las piezas para que casen con la piel del cuerpo (el sombreador la multiplica por 0,7). */
function colorRasgos(piel: string) {
  return new THREE.Color(piel).multiplyScalar(0.62);
}

/** Punto más adelantado de la cara cerca de (x, y). */
function superficie(m: MedidasCabeza, x: number, y: number, radio = 0.007) {
  let z = -Infinity;
  const p = m.puntos;
  for (let i = 0; i < p.length; i += 3) {
    if (Math.abs(p[i] - x) < radio && Math.abs(p[i + 1] - y) < radio) z = Math.max(z, p[i + 2]);
  }
  return Number.isFinite(z) ? z : m.ojoZ;
}

/** Lado de la cabeza (x más grande) a la altura `y`: dónde va la oreja. */
function lado(m: MedidasCabeza, y: number) {
  let x = 0;
  let z = m.centro.z;
  const p = m.puntos;
  for (let i = 0; i < p.length; i += 3) {
    if (Math.abs(p[i + 1] - y) < 0.008 && p[i] > x && p[i + 2] < m.ojoZ - 0.03) {
      x = p[i];
      z = p[i + 2];
    }
  }
  return { x, z };
}

/**
 * Oreja de ogro: hoja ancha y puntiaguda, algo carnosa, que sale hacia fuera y se inclina hacia atrás y
 * arriba (nada de trompetillas). Geometría en coordenadas de la oreja: base en el origen, punta en +X.
 */
function geometriaOreja() {
  // Perfil de hoja (ancho según la distancia a la cabeza) girado alrededor de su eje
  const perfil: THREE.Vector2[] = [];
  const N = 9;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const ancho = 0.028 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.12)) * (1 - 0.55 * t);
    perfil.push(new THREE.Vector2(Math.max(0.0008, ancho), t * 0.1));
  }
  const g = new THREE.LatheGeometry(perfil, 12);
  // Lathe sale a lo largo de +Y: se tumba a +X y se aplasta (oreja plana)
  g.rotateZ(-Math.PI / 2);
  g.scale(1, 1.25, 0.4);
  // Un poco curvada hacia delante en la punta (cuenco de la oreja)
  const pos = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, pos.getZ(i) + 0.12 * x * x * 10);
  }
  g.computeVertexNormals();
  return g;
}

/** Piezas de la cara de Cherk (en coordenadas de reposo; quien las use las cuelga del hueso de la cabeza). */
export function rasgosOgro(m: MedidasCabeza, piel: string): THREE.Group {
  const grupo = new THREE.Group();
  grupo.name = 'rasgos-ogro';
  const matPiel = new THREE.MeshStandardMaterial({ color: colorRasgos(piel), roughness: 0.62 });
  const matDiente = new THREE.MeshStandardMaterial({ color: '#efe6c8', roughness: 0.35 });
  const y0 = m.ojoY;

  // Nariz: una bola ancha y chata con dos aletas
  const yN = y0 - 0.042;
  const zN = superficie(m, 0, yN);
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.021, 16, 12), matPiel);
  nariz.scale.set(1.35, 1.0, 1.05);
  nariz.position.set(0, yN, zN - 0.004);
  grupo.add(nariz);
  for (const s of [-1, 1]) {
    const aleta = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 12, 8), matPiel);
    aleta.position.set(s * 0.019, yN - 0.008, zN - 0.012);
    grupo.add(aleta);
  }

  // Colmillos de abajo, asomando por las comisuras
  const yB = y0 - 0.088;
  for (const s of [-1, 1]) {
    const x = s * 0.02;
    const colmillo = new THREE.Mesh(new THREE.ConeGeometry(0.0048, 0.017, 8), matDiente);
    colmillo.position.set(x, yB, superficie(m, x, yB, 0.006) - 0.001);
    colmillo.rotation.z = -s * 0.15;
    colmillo.rotation.x = -0.15;
    grupo.add(colmillo);
  }

  // Orejas
  const geo = geometriaOreja();
  // Bajo el borde del casco, a la altura de la nariz: así se ven enteras
  const yO = y0 - 0.034;
  const base = lado(m, yO);
  for (const s of [-1, 1]) {
    const oreja = new THREE.Mesh(geo, matPiel);
    oreja.position.set(s * (base.x - 0.006), yO, base.z);
    // Hacia fuera, levantada 16° y echada hacia atrás 30°
    // (Euler XYZ: primero se levanta la punta en Z y luego se gira hacia su lado y hacia atrás en Y)
    oreja.rotation.set(0, s > 0 ? 0.52 : Math.PI - 0.52, 0.28);
    grupo.add(oreja);
  }

  grupo.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  return grupo;
}
