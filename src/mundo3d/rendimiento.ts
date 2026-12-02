/**
 * Elegir solo la calidad según lo que puede el aparato:
 *  - `medirEquipo`: prueba de ~0,5 s con la tarjeta gráfica (triángulos + relleno de pantalla). La nota
 *    1 es una Intel UHD 620 (portátil normal de 2018).
 *  - Vigilante de cierres: si la vez anterior se cortó de golpe, se empieza un nivel por debajo.
 * Todo lo guardado va en localStorage y nunca falla (dentro de algunos marcos no está permitido).
 */
import * as THREE from 'three';

export const NIVELES = ['minima', 'baja', 'media', 'alta', 'ultra'] as const;
export type Nivel = (typeof NIVELES)[number];

const leer = (k: string) => {
  try {
    return localStorage.getItem('rc3d.' + k);
  } catch {
    return null;
  }
};
const guardar = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem('rc3d.' + k);
    else localStorage.setItem('rc3d.' + k, v);
  } catch {
    // sin almacén: se vuelve a medir cada vez
  }
};
export const memoria = { leer, guardar };

/** ms por pasada de la prueba en la UHD 620 (medido el 30-11-2026). */
const REFERENCIA_MS = 11;

/** Nota del equipo (1 = Intel UHD 620). Más es mejor. */
export function medirEquipo(renderer: THREE.WebGLRenderer): number {
  const W = 1024, H = 768;
  const destino = new THREE.WebGLRenderTarget(W, H);
  const escena = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(60, W / H, 0.1, 100);
  cam.position.z = 14;
  escena.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1), new THREE.DirectionalLight(0xffffff, 2));
  const geo = new THREE.IcosahedronGeometry(1, 14); // 4.500 triángulos
  const mat = new THREE.MeshStandardMaterial({ color: 0x88aa66, roughness: 0.6 });
  const bolas = new THREE.InstancedMesh(geo, mat, 90);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 90; i++) bolas.setMatrixAt(i, m.makeTranslation(((i % 10) - 4.5) * 1.7, (Math.floor(i / 10) - 4) * 1.5, (i % 7) - 3));
  // Capas de pantalla completa (como las hojas y la hierba, que se pisan unas a otras)
  const capa = new THREE.MeshStandardMaterial({ color: 0x336633, transparent: true, opacity: 0.1, depthWrite: false });
  const capas: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), capa);
    c.position.z = 3 + i * 0.1;
    capas.push(c);
  }
  escena.add(bolas, ...capas);
  const antes = renderer.getRenderTarget();
  const sombras = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setRenderTarget(destino);
  const px = new Uint8Array(4);
  const pasada = () => {
    const t = performance.now();
    renderer.render(escena, cam);
    renderer.readRenderTargetPixels(destino, 0, 0, 1, 1, px); // espera a que la tarjeta acabe
    return performance.now() - t;
  };
  for (let i = 0; i < 4; i++) pasada(); // compila y calienta
  const ms: number[] = [];
  const t0 = performance.now();
  while (ms.length < 8 || (performance.now() - t0 < 400 && ms.length < 60)) ms.push(pasada());
  renderer.setRenderTarget(antes);
  renderer.shadowMap.enabled = sombras;
  for (const x of [destino, geo, mat, capa, bolas]) x.dispose();
  for (const c of capas) c.geometry.dispose();
  ms.sort((a, b) => a - b);
  return REFERENCIA_MS / ms[Math.floor(ms.length / 6)]; // de las rápidas: las lentas son ruido de otros programas
}

/** Nivel para una nota y un número de píxeles de pantalla. En iPad/iPhone, como mucho media (memoria). */
export function nivelPara(nota: number, megapixeles: number, ios: boolean): Nivel {
  // Medido en una UHD 620 (30-11, vía ligera): nota 0,7 con batería y 1 enchufada -> baja a 30. En iPad (2,7-3,7) -> media
  const n = nota / Math.max(0.8, Math.min(2, megapixeles / 1.3));
  const i = n < 0.3 ? 0 : n < 1.15 ? 1 : n < 2.4 ? 2 : n < 6 ? 3 : 4;
  return NIVELES[ios ? Math.min(2, i) : i];
}

/** Un nivel por debajo (o el mismo, si ya es el último). */
export const unoMenos = (n: string) => NIVELES[Math.max(0, NIVELES.indexOf(n as Nivel) - 1)];

/** Nombre de esta pestaña (sobrevive a recargas, también a la automática tras un cierre por memoria). */
const pestana = (() => {
  try {
    const v = sessionStorage.getItem('rc3d.pestana') ?? Math.random().toString(36).slice(2);
    sessionStorage.setItem('rc3d.pestana', v);
    return v;
  } catch {
    return 'x';
  }
})();

/**
 * Vigilante de cierres: mientras se rueda hay una marca (calidad, hora y pestaña) que se renueva cada 4 s;
 * al salir bien se quita. Si al entrar sigue ahí y es de esta misma pestaña, o lleva más de 10 s sin
 * renovarse, la vez anterior se cortó. (Una marca reciente de otra pestaña es que está abierta.)
 */
export function cierreAnterior(): string | null {
  const [calidad, hora, de] = (leer('rodando') ?? '').split('|');
  if (!calidad) return null;
  const cortado = de === pestana || Date.now() - Number(hora) > 10_000;
  if (cortado) guardar('rodando', null);
  return cortado ? calidad : null;
}
export function vigilar(calidad: () => string) {
  const poner = () => !document.hidden && guardar('rodando', `${calidad()}|${Date.now()}|${pestana}`);
  // Solo quita la suya (puede haber otra pestaña rodando)
  const quitar = () => leer('rodando')?.endsWith('|' + pestana) && guardar('rodando', null);
  poner();
  setInterval(poner, 4000);
  addEventListener('pagehide', quitar);
  // Al esconder la página el sistema puede cerrarla sin avisar: eso no es un fallo nuestro
  document.addEventListener('visibilitychange', () => (document.hidden ? quitar() : poner()));
}
