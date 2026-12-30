/**
 * Relojes que no se paran con la web tapada.
 *
 * Con la ventana de RideCrew tapada o minimizada (viendo una serie), Chrome frena los
 * `setInterval` de la página: a uno por segundo y, pasados 5 minutos, a uno por minuto. La
 * física, la grabación y el ERG van con estos relojes. Mientras está abierta la ventana
 * flotante (que sí se ve), los relojes los mueve ella y siguen a su ritmo normal.
 */
interface Reloj {
  fn: () => void;
  ms: number;
  id: number;
  en: Window;
}

let motor: Window = window;
let siguiente = 1;
const relojes = new Map<number, Reloj>();

/** Como `setInterval`, pero lo mueve la ventana flotante si está abierta. */
export function intervalo(fn: () => void, ms: number): number {
  const h = siguiente++;
  relojes.set(h, { fn, ms, id: motor.setInterval(fn, ms), en: motor });
  return h;
}

export function quitarIntervalo(h: number | null | undefined) {
  if (h == null) return;
  const r = relojes.get(h);
  if (!r) return;
  try {
    r.en.clearInterval(r.id);
  } catch {
    // la ventana flotante ya se cerró
  }
  relojes.delete(h);
}

/** Pasa todos los relojes a otra ventana (la flotante) o de vuelta a la principal (null). */
export function moverRelojesA(w: Window | null) {
  const nuevo = w ?? window;
  if (nuevo === motor) return;
  for (const r of relojes.values()) {
    try {
      r.en.clearInterval(r.id);
    } catch {
      // ventana cerrada
    }
    r.id = nuevo.setInterval(r.fn, r.ms);
    r.en = nuevo;
  }
  motor = nuevo;
}
