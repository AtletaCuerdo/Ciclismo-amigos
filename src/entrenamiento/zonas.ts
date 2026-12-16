/**
 * Distribución por zonas (como intervals.icu): cuánto tiempo exacto se ha pasado en cada una de las
 * 7 zonas de vatios (% del FTP, modelo de Coggan) y de las 5 zonas de pulso (% de la FC máxima).
 * Una muestra = 1 segundo en marcha. También el TSS (con la potencia normalizada).
 */
import type { Muestra } from './tipos';

export interface Zona {
  id: string;
  nombre: string;
  /** Rango en texto («56-75 %»). */
  rango: string;
  color: string;
  /** Límite superior (fracción del FTP o de la FC máx.), sin incluir. */
  hasta: number;
}

export const ZONAS_POTENCIA: Zona[] = [
  { id: 'Z1', nombre: 'Recuperación', rango: '< 56 %', color: '#94a3b8', hasta: 0.555 },
  { id: 'Z2', nombre: 'Resistencia', rango: '56-75 %', color: '#60a5fa', hasta: 0.755 },
  { id: 'Z3', nombre: 'Tempo', rango: '76-90 %', color: '#4ade80', hasta: 0.905 },
  { id: 'Z4', nombre: 'Umbral', rango: '91-105 %', color: '#facc15', hasta: 1.055 },
  { id: 'Z5', nombre: 'VO2 máx.', rango: '106-120 %', color: '#fb923c', hasta: 1.205 },
  { id: 'Z6', nombre: 'Anaeróbica', rango: '121-150 %', color: '#ef4444', hasta: 1.505 },
  { id: 'Z7', nombre: 'Neuromuscular', rango: '> 150 %', color: '#a855f7', hasta: Infinity },
];

export const ZONAS_PULSO: Zona[] = [
  { id: 'Z1', nombre: 'Muy suave', rango: '< 60 %', color: '#60a5fa', hasta: 0.6 },
  { id: 'Z2', nombre: 'Resistencia', rango: '60-70 %', color: '#4ade80', hasta: 0.7 },
  { id: 'Z3', nombre: 'Tempo', rango: '70-80 %', color: '#facc15', hasta: 0.8 },
  { id: 'Z4', nombre: 'Umbral', rango: '80-90 %', color: '#fb923c', hasta: 0.9 },
  { id: 'Z5', nombre: 'Máximo', rango: '> 90 %', color: '#ef4444', hasta: Infinity },
];

/** Segundos en cada zona; `referencia` = FTP (W) o FC máxima (ppm). */
function repartir(valores: (number | undefined)[], referencia: number, zonas: Zona[]): number[] {
  const t = zonas.map(() => 0);
  if (!(referencia > 0)) return t;
  for (const v of valores) {
    if (v === undefined || !Number.isFinite(v)) continue;
    const f = v / referencia;
    const i = zonas.findIndex((z) => f < z.hasta);
    t[i < 0 ? zonas.length - 1 : i]++;
  }
  return t;
}

/** Segundos en cada una de las 7 zonas de vatios (vacío si la sesión no tiene potencia). */
export function tiempoZonasPotencia(muestras: Muestra[], ftp: number): number[] | null {
  if (!muestras.some((m) => m.p !== undefined)) return null;
  return repartir(muestras.map((m) => (m.p === undefined ? undefined : Math.max(0, m.p))), ftp, ZONAS_POTENCIA);
}

/** Segundos en cada una de las 5 zonas de pulso (null si no hubo pulsómetro en casi toda la sesión). */
export function tiempoZonasPulso(muestras: Muestra[], fcMax: number): number[] | null {
  const conPulso = muestras.filter((m) => m.hr && m.hr > 30).length;
  if (conPulso < 60) return null;
  return repartir(muestras.map((m) => (m.hr && m.hr > 30 ? m.hr : undefined)), fcMax, ZONAS_PULSO);
}

/** Potencia normalizada (media de 30 s elevada a la cuarta). */
export function potenciaNormalizada(muestras: Muestra[]): number | undefined {
  const p = muestras.map((m) => Math.max(0, m.p ?? 0));
  if (!muestras.some((m) => m.p !== undefined) || p.length < 30) return undefined;
  let suma = 0;
  let suma4 = 0;
  let n = 0;
  for (let i = 0; i < p.length; i++) {
    suma += p[i];
    if (i >= 30) suma -= p[i - 30];
    if (i >= 29) {
      suma4 += (suma / 30) ** 4;
      n++;
    }
  }
  return n ? (suma4 / n) ** 0.25 : undefined;
}

/** TSS de la sesión: horas × IF² × 100 (IF = potencia normalizada / FTP). */
export function tssDe(muestras: Muestra[], ftp: number): number | undefined {
  const np = potenciaNormalizada(muestras);
  if (np === undefined || !(ftp > 0)) return undefined;
  const fi = np / ftp;
  return Math.round((muestras.length / 3600) * fi * fi * 100);
}

/** Zonas de vatios para el editor: límites en % del FTP (enteros) y el valor que se pone al elegirla. */
export const ZONAS_EDITOR = [
  { id: 'Z1', nombre: 'Recuperación', min: 40, max: 55, centro: 50 },
  { id: 'Z2', nombre: 'Resistencia', min: 56, max: 75, centro: 65 },
  { id: 'Z3', nombre: 'Tempo', min: 76, max: 90, centro: 83 },
  { id: 'Z4', nombre: 'Umbral', min: 91, max: 105, centro: 98 },
  { id: 'Z5', nombre: 'VO2 máx.', min: 106, max: 120, centro: 113 },
  { id: 'Z6', nombre: 'Anaeróbica', min: 121, max: 150, centro: 135 },
  { id: 'Z7', nombre: 'Neuromuscular', min: 151, max: 250, centro: 160 },
] as const;

/** Zona (índice en ZONAS_EDITOR) de una potencia en % del FTP. */
export function zonaEditorDe(pct: number) {
  const i = ZONAS_POTENCIA.findIndex((z) => pct / 100 < z.hasta);
  return i < 0 ? ZONAS_POTENCIA.length - 1 : i;
}
