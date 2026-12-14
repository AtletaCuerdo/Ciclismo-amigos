/**
 * Entrenamientos escritos como texto (al estilo de intervals.icu), solo por tiempo:
 *
 *   Calentamiento
 *   - 10m 50-75%
 *
 *   Series 4x
 *   - 4m 105%
 *   - 3m 55%
 *
 *   - 5m 50%
 *
 * Cada paso es una línea con una duración (1h, 10m, 30s, 1m30s, 2', 45") y una potencia
 * (75%, 50-75% = rampa, 240w, 200-260w, Z1…Z7). «libre» o «a tope»: sin ERG (tests).
 * Una línea con «Nx» (4x, 3×) repite los pasos que van debajo hasta la siguiente línea en blanco.
 * Las demás líneas sin duración son títulos (no cuentan). Los vatios se pasan a % del FTP.
 */
import type { Bloque, Parte } from './tipos';

/** Mitad de cada zona de vatios (% del FTP). */
const ZONA_PCT: Record<string, number> = { 1: 50, 2: 65, 3: 83, 4: 98, 5: 113, 6: 135, 7: 160 };

export interface ErrorTexto {
  linea: number;
  mensaje: string;
}

interface Paso {
  s: number;
  desde: number;
  hasta: number;
  libre: boolean;
}

const num = (t: string) => Number(t.replace(',', '.'));
const redondear = (pct: number) => Math.round(pct * 10) / 10;

/** Segundos de un trozo de texto como «1h», «10m», «1m30s», «90s», «2'», «45"» (o null). */
function leerDuracion(t: string): number | null {
  const m = /^(?:(\d+(?:[.,]\d+)?)h)?(?:(\d+(?:[.,]\d+)?)(?:min|m|'|′))?(?:(\d+(?:[.,]\d+)?)(?:seg|s|"|″))?$/i.exec(t);
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  return Math.round((m[1] ? num(m[1]) * 3600 : 0) + (m[2] ? num(m[2]) * 60 : 0) + (m[3] ? num(m[3]) : 0));
}

/** Potencia de un trozo: «75%», «50-75%», «240w», «200-260w», «Z3» → [desde, hasta] en % del FTP. */
function leerPotencia(t: string, ftp: number): [number, number] | null {
  const z = /^z([1-7])$/i.exec(t);
  if (z) return [ZONA_PCT[z[1]], ZONA_PCT[z[1]]];
  const m = /^(\d+(?:[.,]\d+)?)(?:-(\d+(?:[.,]\d+)?))?(%|w)$/i.exec(t);
  if (!m) return null;
  const a = num(m[1]);
  const b = m[2] ? num(m[2]) : a;
  if (m[3].toLowerCase() === 'w') return [redondear((a / ftp) * 100), redondear((b / ftp) * 100)];
  return [a, b];
}

/** Lee el texto y lo convierte en bloques (con los errores de cada línea). */
export function leerTexto(texto: string, ftp: number): { bloques: Bloque[]; errores: ErrorTexto[] } {
  const errores: ErrorTexto[] = [];
  const bloques: Bloque[] = [];
  let grupo: { veces: number; pasos: Paso[]; linea: number } | null = null;

  const cerrarGrupo = () => {
    if (!grupo) return;
    const g = grupo;
    grupo = null;
    if (!g.pasos.length) {
      errores.push({ linea: g.linea, mensaje: `«${g.veces}x» no tiene pasos debajo` });
      return;
    }
    const constantes = g.pasos.every((p) => p.desde === p.hasta && !p.libre);
    if (g.pasos.length === 2 && constantes) {
      const [on, off] = g.pasos;
      bloques.push({ tipo: 'intervalos', repeticiones: g.veces, onS: on.s, onPotencia: on.desde, offS: off.s, offPotencia: off.desde });
    } else if (g.veces === 1) {
      g.pasos.forEach((p) => bloques.push(aBloque(p)));
    } else {
      const partes: Parte[] = g.pasos.map((p) => (p.desde === p.hasta ? { duracionS: p.s, potencia: p.desde } : { duracionS: p.s, potencia: p.desde, hasta: p.hasta }));
      bloques.push({ tipo: 'serie', repeticiones: g.veces, partes });
    }
  };

  texto.split(/\r?\n/).forEach((original, i) => {
    const linea = i + 1;
    // Quita viñetas y une «50 - 75 %» → «50-75%»
    const limpio = original
      .trim()
      .replace(/^[-•*·]\s*/, '')
      .replace(/(\d)\s*[-–]\s*(\d)/g, '$1-$2')
      .replace(/(\d)\s+(%|w\b)/gi, '$1$2');
    if (!limpio) {
      cerrarGrupo();
      return;
    }
    const trozos = limpio.split(/\s+/);
    let s: number | null = null;
    let pot: [number, number] | null = null;
    let libre = /\b(libre|a tope)\b/i.test(limpio);
    for (const t of trozos) {
      if (s === null) {
        const d = leerDuracion(t);
        if (d !== null) {
          s = d;
          continue;
        }
      }
      if (pot === null) {
        const p = leerPotencia(t, ftp);
        if (p) pot = p;
      }
    }
    if (s === null) {
      // Sin duración: título o «Nx» (repeticiones)
      const rep = /(?:^|\s)(\d+)\s*[x×](?:\s|$)/i.exec(` ${limpio} `);
      if (rep) {
        cerrarGrupo();
        const veces = Number(rep[1]);
        if (veces < 1 || veces > 50) errores.push({ linea, mensaje: 'Las repeticiones van de 1 a 50' });
        grupo = { veces: Math.min(50, Math.max(1, veces)), pasos: [], linea };
      } else if (pot) errores.push({ linea, mensaje: 'Falta la duración (por ejemplo 5m o 30s)' });
      else cerrarGrupo();
      return;
    }
    if (!pot) {
      if (libre) pot = [100, 100];
      else {
        errores.push({ linea, mensaje: 'Falta la potencia (por ejemplo 75%, 50-70%, 240w o Z2)' });
        return;
      }
    }
    if (s < 5 || s > 6 * 3600) {
      errores.push({ linea, mensaje: 'Cada paso dura entre 5 segundos y 6 horas' });
      return;
    }
    if (Math.max(...pot) > 300 || Math.min(...pot) < 0) {
      errores.push({ linea, mensaje: 'La potencia va del 0 % al 300 % del FTP' });
      return;
    }
    if (pot[0] !== pot[1]) libre = false;
    const paso: Paso = { s, desde: pot[0], hasta: pot[1], libre };
    if (grupo) grupo.pasos.push(paso);
    else bloques.push(aBloque(paso));
  });
  cerrarGrupo();
  return { bloques, errores };
}

function aBloque(p: Paso): Bloque {
  if (p.desde !== p.hasta) return { tipo: 'rampa', duracionS: p.s, desde: p.desde, hasta: p.hasta };
  return { tipo: 'constante', duracionS: p.s, potencia: p.desde, ...(p.libre ? { libre: true } : {}) };
}

/** «1h05m», «10m», «1m30s», «45s». */
export function textoDuracion(s: number) {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = Math.round(s % 60);
  return `${h ? `${h}h` : ''}${m ? `${m}m` : ''}${seg || (!h && !m) ? `${seg}s` : ''}`;
}

const pct = (x: number) => `${String(redondear(x)).replace('.', ',')}%`;

/** Pasa unos bloques a texto (para editar como texto un entrenamiento hecho con bloques). */
export function aTexto(bloques: Bloque[]): string {
  const lineas: string[] = [];
  const separar = () => {
    if (lineas.length && lineas[lineas.length - 1] !== '') lineas.push('');
  };
  for (const b of bloques) {
    if (b.tipo === 'constante') lineas.push(`- ${textoDuracion(b.duracionS)} ${pct(b.potencia)}${b.libre ? ' libre' : ''}`);
    else if (b.tipo === 'rampa') lineas.push(`- ${textoDuracion(b.duracionS)} ${pct(b.desde).replace('%', '')}-${pct(b.hasta)}`);
    else if (b.tipo === 'intervalos') {
      separar();
      lineas.push(`${b.repeticiones}x`, `- ${textoDuracion(b.onS)} ${pct(b.onPotencia)}`, `- ${textoDuracion(b.offS)} ${pct(b.offPotencia)}`, '');
    } else {
      separar();
      lineas.push(`${b.repeticiones}x`);
      for (const p of b.partes)
        lineas.push(`- ${textoDuracion(p.duracionS)} ${p.hasta !== undefined && p.hasta !== p.potencia ? `${pct(p.potencia).replace('%', '')}-${pct(p.hasta)}` : pct(p.potencia)}`);
      lineas.push('');
    }
  }
  return lineas.join('\n').trim();
}

export const EJEMPLO_TEXTO = `Calentamiento
- 10m 50-75%

Activación 3x
- 30s 110%
- 1m 55%

Series 4x
- 4m 105%
- 3m 55%

Vuelta a la calma
- 5m 60-45%`;
