/**
 * Filtro de «picos imposibles» en los vatios grabados.
 *
 * Algunos rodillos mandan de vez en cuando una lectura falsa suelta (José, Elite Suito: 1613 W en un
 * rodaje a 129 W de media). Un esfuerzo de verdad, aunque sea un sprint corto, da varias lecturas altas
 * seguidas (una por segundo); el fallo es una sola lectura entre lecturas normales.
 *
 * Por eso, cuando llega un salto exagerado no se acepta ni se tira enseguida: se espera a la siguiente
 * lectura. Si sigue alta, era real y se queda; si vuelve a lo normal, era un fallo y se cambia por la
 * lectura de antes. Solo se revisan saltos de más del doble del FTP y de más de 2,5 veces lo de los
 * segundos anteriores, y nunca lo que esté cerca de lo que pide el entreno (ERG).
 */
import type { Muestra } from './tipos';

export interface ReferenciaPicos {
  /** FTP del ciclista (W). */
  ftp: number;
  /** Lo que pide ahora el entreno (ERG), si hay. */
  objetivo?: number;
}

export interface CorreccionPico {
  i: number;
  antes: number;
  despues: number;
}

/** Lecturas «altas» que hacen falta para dar por bueno el salto (más si es muy exagerado). */
const confirmacionesPara = (p: number, ftp: number) => (p > 4 * ftp ? 2 : 1);

export class FiltroPicos {
  private pendiente: { desde: number; base: number; sustituto: number; faltan: number } | null = null;

  /** ¿Hay un salto a la espera de confirmar? */
  get esperando() {
    return this.pendiente !== null;
  }

  /**
   * Revisa la última muestra de la lista (recién añadida). Devuelve las muestras que ha corregido
   * (ya cambiadas en la lista) para ajustar las sumas.
   */
  revisar(muestras: Muestra[], ref: ReferenciaPicos): CorreccionPico[] {
    const i = muestras.length - 1;
    const p = muestras[i]?.p;
    if (p === undefined) return [];
    const cambios: CorreccionPico[] = [];
    const pd = this.pendiente;
    if (pd) {
      if (p > pd.base * 1.8) {
        // Sigue alta: es un esfuerzo de verdad
        pd.faltan--;
        if (pd.faltan <= 0) this.pendiente = null;
        return [];
      }
      // Volvió a lo normal: las lecturas altas sueltas eran un fallo
      cambios.push(...this.descartar(muestras, i));
    }
    // ¿Salto sospechoso? (con lo de los 3 segundos anteriores)
    const previas: number[] = [];
    for (let k = i - 1; k >= 0 && previas.length < 3; k--) {
      const q = muestras[k].p;
      if (q !== undefined) previas.push(q);
    }
    if (!previas.length) return cambios;
    const base = previas.reduce((a, b) => a + b, 0) / previas.length;
    const ftp = ref.ftp > 0 ? ref.ftp : 200;
    const loPideElEntreno = ref.objetivo !== undefined && p <= ref.objetivo * 1.5;
    if (p > 2 * ftp && p > 2.5 * Math.max(base, 40) && !loPideElEntreno) {
      this.pendiente = { desde: i, base: Math.max(base, 40), sustituto: previas[0], faltan: confirmacionesPara(p, ftp) };
    }
    return cambios;
  }

  /** Al terminar (o pausar) con un salto aún sin confirmar: se trata como un fallo. */
  cerrar(muestras: Muestra[]): CorreccionPico[] {
    return this.pendiente ? this.descartar(muestras, muestras.length) : [];
  }

  private descartar(muestras: Muestra[], hasta: number): CorreccionPico[] {
    const pd = this.pendiente!;
    this.pendiente = null;
    const cambios: CorreccionPico[] = [];
    for (let k = pd.desde; k < hasta; k++) {
      const m = muestras[k];
      if (m.p !== undefined && m.p > pd.base * 1.8) {
        cambios.push({ i: k, antes: m.p, despues: pd.sustituto });
        m.p = pd.sustituto;
      }
    }
    return cambios;
  }
}
