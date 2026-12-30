/**
 * Relojes que no se paran con la web tapada.
 *
 * Con la pestaña o la ventana de RideCrew tapada (viendo Netflix, otra web u otra app), Chrome
 * frena los `setInterval` de la página: a uno por segundo y, pasados 5 minutos, a uno por minuto
 * (medido el 30-12: en 100 s tapada, 60 avisos de 950). La física, la grabación, el ERG y lo que
 * se manda a la salida en grupo van con estos relojes. Los de un Web Worker no los frena: un
 * trabajador da un latido cada 25 ms y aquí se reparte a cada reloj cuando le toca.
 * Si el navegador no deja crear el trabajador, se usa `setInterval` normal.
 */
interface Reloj {
  fn: () => void;
  ms: number;
  toca: number;
  /** Solo sin trabajador. */
  id?: number;
}

let siguiente = 1;
const relojes = new Map<number, Reloj>();

const LATIDO_MS = 25;
let trabajador: Worker | null | undefined;

function latido() {
  const ahora = performance.now();
  for (const [h, r] of relojes) {
    if (ahora < r.toca) continue;
    // Si se retrasó mucho (el ordenador se durmió), no se repiten las vueltas perdidas
    r.toca = Math.max(r.toca + r.ms, ahora + r.ms / 2);
    try {
      r.fn();
    } catch (e) {
      console.error(e);
    }
    if (!relojes.has(h)) continue; // se quitó a sí mismo
  }
}

function arrancarTrabajador(): Worker | null {
  if (trabajador !== undefined) return trabajador;
  try {
    const codigo = `setInterval(() => postMessage(0), ${LATIDO_MS});`;
    const w = new Worker(URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })));
    w.onmessage = latido;
    w.onerror = () => {
      // Sin trabajador: los relojes pasan a setInterval
      trabajador = null;
      for (const r of relojes.values()) if (r.id === undefined) r.id = window.setInterval(r.fn, r.ms);
    };
    trabajador = w;
  } catch {
    trabajador = null;
  }
  return trabajador;
}

/** Como `setInterval`, pero sigue a su ritmo con la web tapada. */
export function intervalo(fn: () => void, ms: number): number {
  const h = siguiente++;
  const r: Reloj = { fn, ms, toca: performance.now() + ms };
  if (!arrancarTrabajador()) r.id = window.setInterval(fn, ms);
  relojes.set(h, r);
  return h;
}

export function quitarIntervalo(h: number | null | undefined) {
  if (h == null) return;
  const r = relojes.get(h);
  if (!r) return;
  if (r.id !== undefined) window.clearInterval(r.id);
  relojes.delete(h);
}
