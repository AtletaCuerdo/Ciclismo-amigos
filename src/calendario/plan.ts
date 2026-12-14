/**
 * Entrenamientos programados en el calendario («plan»): qué toca cada día.
 *
 * Se guarda en el navegador (`rodillos.plan`) y, con cuenta, en `usuarios/{uid}/plan/{id}`. Lo borrado
 * se apunta en `usuarios/{uid}/borrados/c_{id}` (como los entrenos propios) para que otro aparato no
 * lo vuelva a subir. Cada programado lleva una copia del entreno: así sigue valiendo aunque el
 * original cambie o se borre.
 */
import { useSyncExternalStore } from 'react';
import type { Entrenamiento } from '../entrenamientos/tipos';

export interface Programado {
  id: string;
  /** Día en hora local: «2026-12-14». */
  dia: string;
  entreno: Entrenamiento;
  /** Última modificación (para quedarse con la más nueva al juntar aparatos). */
  t: number;
}

const CLAVE = 'rodillos.plan';
const CLAVE_BORRADOS = 'rodillos.planBorrados';
export const claveBorradoPlan = (id: string) => `c_${id}`;

type Fb = typeof import('../multijugador/firebase');
const limpio = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

function leerJson<T>(clave: string, defecto: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(clave) || 'null');
    return v ?? defecto;
  } catch {
    return defecto;
  }
}
function escribirJson(clave: string, v: unknown) {
  try {
    localStorage.setItem(clave, JSON.stringify(v));
  } catch {
    // sin almacenamiento
  }
}

let plan: Programado[] = leerJson<Programado[]>(CLAVE, []).filter((p) => p && p.id && p.dia && p.entreno);
const oyentes = new Set<() => void>();
function cambiado(nuevo: Programado[]) {
  plan = [...nuevo].sort((a, b) => a.dia.localeCompare(b.dia) || a.t - b.t);
  escribirJson(CLAVE, plan);
  oyentes.forEach((f) => f());
}

/** Nube activa (con cuenta y ya sincronizada): lo que cambie se manda al momento. */
let nube: { fb: Fb; uid: string } | null = null;

export function usePlan(): Programado[] {
  return useSyncExternalStore(
    (f) => {
      oyentes.add(f);
      return () => oyentes.delete(f);
    },
    () => plan,
  );
}

export function leerPlan() {
  return plan;
}

/** «2026-12-14» del día de esa fecha (hora local). */
export function diaDe(fecha: Date | number) {
  const d = new Date(fecha);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function programar(dia: string, e: Entrenamiento) {
  // Sin la marca de «de un amigo» (es una copia para mí)
  const { deAmigo: _d, ...entreno } = e;
  const p: Programado = { id: `pl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, dia, entreno, t: Date.now() };
  cambiado([...plan, p]);
  if (nube) void nube.fb.set(nube.fb.ref(nube.fb.db, `usuarios/${nube.uid}/plan/${p.id}`), limpio(p)).catch(() => {});
}

export function moverProgramado(id: string, dia: string) {
  const p = plan.find((x) => x.id === id);
  if (!p) return;
  const nuevo = { ...p, dia, t: Date.now() };
  cambiado(plan.map((x) => (x.id === id ? nuevo : x)));
  if (nube) void nube.fb.set(nube.fb.ref(nube.fb.db, `usuarios/${nube.uid}/plan/${id}`), limpio(nuevo)).catch(() => {});
}

export function quitarProgramado(id: string) {
  cambiado(plan.filter((x) => x.id !== id));
  const pendientes = leerJson<Record<string, number>>(CLAVE_BORRADOS, {});
  pendientes[claveBorradoPlan(id)] = Date.now();
  escribirJson(CLAVE_BORRADOS, pendientes);
  if (nube) void subirBorrados(nube.fb, nube.uid);
}

async function subirBorrados(fb: Fb, uid: string) {
  const pendientes = leerJson<Record<string, number>>(CLAVE_BORRADOS, {});
  if (!Object.keys(pendientes).length) return;
  const cambios: Record<string, unknown> = {};
  for (const [c, t] of Object.entries(pendientes)) {
    cambios[`borrados/${c}`] = t;
    cambios[`plan/${c.slice(2)}`] = null;
  }
  await fb.update(fb.ref(fb.db, `usuarios/${uid}`), cambios);
  const ahora = leerJson<Record<string, number>>(CLAVE_BORRADOS, {});
  for (const c of Object.keys(pendientes)) delete ahora[c];
  escribirJson(CLAVE_BORRADOS, ahora);
}

/**
 * Junta el plan de este aparato con el de la nube (gana el `t` más nuevo de cada uno, y lo borrado en
 * cualquier aparato no vuelve) y deja la nube activa para los cambios siguientes.
 */
export async function sincronizarPlan(fb: Fb, uid: string) {
  const base = `usuarios/${uid}`;
  const [planNube, borradosNube] = await Promise.all([
    fb.get(fb.ref(fb.db, `${base}/plan`)).then((s) => (s.val() ?? {}) as Record<string, Programado>),
    fb.get(fb.ref(fb.db, `${base}/borrados`)).then((s) => (s.val() ?? {}) as Record<string, number>),
  ]);
  const pendientes = leerJson<Record<string, number>>(CLAVE_BORRADOS, {});
  const borrado = (id: string) => !!(borradosNube[claveBorradoPlan(id)] || pendientes[claveBorradoPlan(id)]);
  const juntos = new Map<string, Programado>();
  for (const p of Object.values(planNube)) if (p && p.id && p.dia && p.entreno) juntos.set(p.id, p);
  const subir: Record<string, unknown> = {};
  for (const p of plan) {
    const n = juntos.get(p.id);
    if (!n || p.t > n.t) {
      juntos.set(p.id, p);
      if (!borrado(p.id)) subir[`plan/${p.id}`] = limpio(p);
    }
  }
  const lista = [...juntos.values()].filter((p) => !borrado(p.id) && Array.isArray(p.entreno.bloques));
  if (Object.keys(subir).length) await fb.update(fb.ref(fb.db, base), subir);
  cambiado(lista);
  nube = { fb, uid };
  await subirBorrados(fb, uid).catch(() => {});
}

export function desactivarNubePlan() {
  nube = null;
}
