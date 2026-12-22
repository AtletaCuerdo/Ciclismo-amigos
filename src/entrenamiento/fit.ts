/**
 * Archivo FIT (el formato de Garmin que usan Zwift o MyWhoosh) para subir a Strava.
 *
 * Frente al TCX tiene dos ventajas que Strava sí respeta:
 * - Dentro del archivo va que es una actividad virtual (sport = ciclismo, sub_sport =
 *   virtual_activity): Strava la crea como «Virtual Ride» y usa la altitud del archivo en vez de
 *   recalcularla con su mapa (en el mar sería 0).
 * - Lleva una vuelta (lap) por cada intervalo del entrenamiento: con ellas Strava dibuja el
 *   «Análisis del entrenamiento».
 */
import { prepararGeo, type Geo } from './tcx';
import type { Entreno, Muestra } from './tipos';

/** Segundos del FIT: desde el 31-12-1989 (UTC). */
const fitTiempo = (ms: number) => Math.round(ms / 1000) - 631065600;
/** Grados → semicírculos (posición GPS en FIT). */
const semicirculos = (grados: number) => Math.round((grados * 2 ** 31) / 180);

// Tipos base de FIT: [código, bytes]
type TipoBase = 'enum' | 'uint8' | 'uint16' | 'uint32' | 'sint32' | 'uint32z' | 'string16';
const BASE: Record<TipoBase, [number, number]> = {
  enum: [0x00, 1],
  uint8: [0x02, 1],
  uint16: [0x84, 2],
  uint32: [0x86, 4],
  sint32: [0x85, 4],
  uint32z: [0x8c, 4],
  string16: [0x07, 16],
};
/** Valor «no válido» de cada tipo (campo sin dato). */
const INVALIDO: Record<TipoBase, number> = {
  enum: 0xff,
  uint8: 0xff,
  uint16: 0xffff,
  uint32: 0xffffffff,
  sint32: 0x7fffffff,
  uint32z: 0,
  string16: 0,
};

type Campo = [numero: number, tipo: TipoBase];

/** Escribe mensajes FIT en un búfer que crece. */
class EscritorFit {
  private bytes: number[] = [];
  private definidos = new Map<number, string>();

  private u8(v: number) {
    this.bytes.push(v & 0xff);
  }
  private valor(tipo: TipoBase, v: number | string | undefined) {
    const [, n] = BASE[tipo];
    if (tipo === 'string16') {
      const texto = new TextEncoder().encode(String(v ?? '')).slice(0, n - 1);
      for (let i = 0; i < n; i++) this.u8(i < texto.length ? texto[i] : 0);
      return;
    }
    let x = v === undefined || Number.isNaN(v) ? INVALIDO[tipo] : Math.round(v as number);
    if (tipo === 'sint32' && x < 0) x = x >>> 0;
    for (let i = 0; i < n; i++) this.u8(Math.floor(x / 2 ** (8 * i)));
  }

  /**
   * Escribe un mensaje. Cada tipo de mensaje usa su propio número local (0-15) y se define una
   * sola vez (si cambian los campos, se vuelve a definir).
   */
  mensaje(local: number, global: number, campos: Campo[], valores: (number | string | undefined)[]) {
    const firma = `${global}|${campos.map((c) => c.join(':')).join(',')}`;
    if (this.definidos.get(local) !== firma) {
      this.u8(0x40 | local); // cabecera de definición
      this.u8(0); // reservado
      this.u8(0); // little endian
      this.u8(global & 0xff);
      this.u8(global >> 8);
      this.u8(campos.length);
      for (const [num, tipo] of campos) {
        this.u8(num);
        this.u8(BASE[tipo][1]);
        this.u8(BASE[tipo][0]);
      }
      this.definidos.set(local, firma);
    }
    this.u8(local); // cabecera de datos
    campos.forEach(([, tipo], i) => this.valor(tipo, valores[i]));
  }

  /** Archivo completo: cabecera de 14 bytes + datos + CRC. */
  archivo(): Uint8Array {
    const datos = this.bytes;
    const cab = [14, 0x20, 0x54, 0x08, ...[0, 1, 2, 3].map((i) => (datos.length >>> (8 * i)) & 0xff), 0x2e, 0x46, 0x49, 0x54];
    const crcCab = crc(cab);
    const todo = [...cab, crcCab & 0xff, crcCab >> 8, ...datos];
    const crcTodo = crc(todo);
    return Uint8Array.from([...todo, crcTodo & 0xff, crcTodo >> 8]);
  }
}

const TABLA_CRC = [
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400,
];
/** CRC-16 de FIT. */
function crc(bytes: number[]) {
  let c = 0;
  for (const b of bytes) {
    let t = TABLA_CRC[c & 0xf];
    c = (c >> 4) & 0x0fff;
    c = c ^ t ^ TABLA_CRC[b & 0xf];
    t = TABLA_CRC[c & 0xf];
    c = (c >> 4) & 0x0fff;
    c = c ^ t ^ TABLA_CRC[(b >> 4) & 0xf];
  }
  return c;
}

// Mensajes globales y enumerados de FIT
const M = { fileId: 0, sesion: 18, vuelta: 19, registro: 20, evento: 21, actividad: 34 };
const CICLISMO = 2;
const CARRERA = 1;
const VIRTUAL = 58; // sub_sport virtual_activity

/** Resumen de un tramo de muestras (para cada vuelta y para la sesión). */
function resumir(m: Muestra[], altitudes: (number | undefined)[]) {
  const media = (f: (x: Muestra) => number | undefined, sinCeros = false) => {
    const v = m.map(f).filter((x): x is number => x !== undefined && (!sinCeros || x > 0));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : undefined;
  };
  const maximo = (f: (x: Muestra) => number | undefined) => {
    const v = m.map(f).filter((x): x is number => x !== undefined);
    return v.length ? Math.max(...v) : undefined;
  };
  let subida = 0;
  for (let i = 1; i < altitudes.length; i++) {
    const a = altitudes[i];
    const b = altitudes[i - 1];
    if (a !== undefined && b !== undefined && a > b) subida += a - b;
  }
  return {
    potencia: media((x) => x.p),
    potenciaMax: maximo((x) => x.p),
    pulso: media((x) => x.hr, true),
    pulsoMax: maximo((x) => x.hr),
    cadencia: media((x) => x.c, true),
    subida,
  };
}

/** Tipo de vuelta (intensity de FIT): trabajo, descanso, calentamiento o vuelta a la calma. */
export type TipoVuelta = 'trabajo' | 'descanso' | 'calentamiento' | 'calma';

/**
 * Vueltas de la sesión: [primera muestra, muestra siguiente a la última, tipo]. Una por intervalo
 * del entrenamiento (`resumen.vueltas`) o una sola si se rodó libre. Las de vatios bajos (< 60 %
 * del FTP, o < 60 % de la vuelta más fuerte si no se sabe el FTP) son descanso; si caen al
 * principio o al final, calentamiento o vuelta a la calma. TrainingPeaks, Garmin Connect o
 * intervals.icu las enseñan como los bloques del entreno.
 */
export function vueltasSesion(e: Entreno): [number, number, TipoVuelta][] {
  const m = e.muestras;
  if (!m.length) return [];
  const cortes = [...new Set([0, ...(e.resumen.vueltas ?? []).filter((k) => k > 0 && k < m.length), m.length])].sort(
    (a, b) => a - b,
  );
  const tramos: [number, number][] = [];
  for (let k = 0; k < cortes.length - 1; k++) if (cortes[k + 1] > cortes[k]) tramos.push([cortes[k], cortes[k + 1]]);
  const medias = tramos.map(([a, b]) => {
    let suma = 0;
    let n = 0;
    for (let i = a; i < b; i++) {
      const p = m[i].p;
      if (p !== undefined) {
        suma += p;
        n++;
      }
    }
    return n ? suma / n : undefined;
  });
  if (tramos.length < 2) return tramos.map(([a, b]) => [a, b, 'trabajo']);
  const conocidas = medias.filter((x): x is number => x !== undefined);
  const referencia = e.resumen.ftp ?? (conocidas.length ? Math.max(...conocidas) : 0);
  const flojo = medias.map((x) => x !== undefined && referencia > 0 && x < referencia * 0.6);
  // Calentamiento: las vueltas flojas seguidas del principio; vuelta a la calma: las del final
  let ini = 0;
  while (ini < tramos.length && flojo[ini]) ini++;
  let fin = tramos.length - 1;
  while (fin >= ini && flojo[fin]) fin--;
  return tramos.map(([a, b], k): [number, number, TipoVuelta] => [
    a,
    b,
    !flojo[k] ? 'trabajo' : k < ini ? 'calentamiento' : k > fin ? 'calma' : 'descanso',
  ]);
}
const INTENSIDAD_FIT: Record<TipoVuelta, number> = { trabajo: 0, descanso: 1, calentamiento: 2, calma: 3 };

/**
 * Genera el FIT de la sesión. `geo` (opcional) da la posición en el mapa virtual y la altitud
 * del circuito. Las vueltas empiezan en las muestras de `resumen.vueltas` (una por intervalo).
 */
export function generarFit(e: Entreno, geo: Geo | null = null): Uint8Array {
  const w = new EscritorFit();
  const m = e.muestras;
  const r = e.resumen;
  const deporte = r.deporte === 'correr' ? CARRERA : CICLISMO;
  const inicio = fitTiempo(e.inicio);
  const fin = m.length ? fitTiempo(m[m.length - 1].t) : inicio + r.duracionS;
  const posiciones = m.map((x) => (geo && x.s !== undefined ? geo(x.s, x.t) : null));
  const altitudes = m.map((x, i) => posiciones[i]?.alt ?? (x.alt !== 0 ? x.alt : undefined));

  w.mensaje(
    0,
    M.fileId,
    [[0, 'enum'], [1, 'uint16'], [2, 'uint16'], [3, 'uint32z'], [4, 'uint32'], [8, 'string16']],
    [4, 255, 1, 20261003, inicio, 'RideCrew'],
  );
  // Cronómetro en marcha
  const evento: Campo[] = [[253, 'uint32'], [0, 'enum'], [1, 'enum']];
  w.mensaje(1, M.evento, evento, [inicio, 0, 0]);

  // Un registro por segundo
  const registro: Campo[] = [
    [253, 'uint32'],
    [0, 'sint32'],
    [1, 'sint32'],
    [2, 'uint16'],
    [3, 'uint8'],
    [4, 'uint8'],
    [5, 'uint32'],
    [6, 'uint16'],
    [7, 'uint16'],
  ];
  m.forEach((x, i) => {
    const g = posiciones[i];
    const alt = altitudes[i];
    w.mensaje(2, M.registro, registro, [
      fitTiempo(x.t),
      g ? semicirculos(g.lat) : undefined,
      g ? semicirculos(g.lon) : undefined,
      alt !== undefined ? (alt + 500) * 5 : undefined,
      x.hr ? Math.min(254, x.hr) : undefined,
      x.c !== undefined ? Math.min(254, x.c) : undefined,
      x.d * 100,
      x.v !== undefined ? (x.v / 3.6) * 1000 : undefined,
      x.p !== undefined ? Math.max(0, Math.min(65534, x.p)) : undefined,
    ]);
  });
  w.mensaje(1, M.evento, evento, [fin, 0, 4]); // cronómetro parado (stop_all)

  // Vueltas: una por intervalo del entrenamiento (o una sola si se rodó libre), con su tipo
  const tramos = vueltasSesion(e);
  const vuelta: Campo[] = [
    [254, 'uint16'],
    [253, 'uint32'],
    [0, 'enum'],
    [1, 'enum'],
    [2, 'uint32'],
    [7, 'uint32'],
    [8, 'uint32'],
    [9, 'uint32'],
    [15, 'uint8'],
    [16, 'uint8'],
    [17, 'uint8'],
    [19, 'uint16'],
    [20, 'uint16'],
    [21, 'uint16'],
    [23, 'enum'],
    [24, 'enum'],
    [25, 'enum'],
    [39, 'enum'],
  ];
  let nVueltas = 0;
  for (let k = 0; k < tramos.length; k++) {
    const [a, b, tipo] = tramos[k];
    const trozo = m.slice(a, b);
    const s = resumir(trozo, altitudes.slice(a, b));
    const t0 = fitTiempo(trozo[0].t);
    const t1 = fitTiempo(trozo[trozo.length - 1].t) + 1;
    const d0 = a > 0 ? m[a - 1].d : 0;
    w.mensaje(3, M.vuelta, vuelta, [
      nVueltas,
      t1,
      9, // lap
      1, // stop
      t0,
      (t1 - t0) * 1000,
      (b - a) * 1000,
      (trozo[trozo.length - 1].d - d0) * 100,
      s.pulso,
      s.pulsoMax,
      s.cadencia,
      s.potencia,
      s.potenciaMax,
      s.subida,
      INTENSIDAD_FIT[tipo],
      k === tramos.length - 1 ? 7 : 0, // session_end en la última, manual en las demás
      deporte,
      VIRTUAL,
    ]);
    nVueltas++;
  }

  // Sesión y actividad
  const s = resumir(m, altitudes);
  w.mensaje(
    4,
    M.sesion,
    [
      [254, 'uint16'],
      [253, 'uint32'],
      [0, 'enum'],
      [1, 'enum'],
      [2, 'uint32'],
      [5, 'enum'],
      [6, 'enum'],
      [7, 'uint32'],
      [8, 'uint32'],
      [9, 'uint32'],
      [11, 'uint16'],
      [16, 'uint8'],
      [17, 'uint8'],
      [18, 'uint8'],
      [20, 'uint16'],
      [21, 'uint16'],
      [22, 'uint16'],
      [25, 'uint16'],
      [26, 'uint16'],
      [28, 'enum'],
    ],
    [
      0,
      fin,
      8, // session
      1, // stop
      inicio,
      deporte,
      VIRTUAL,
      (fin - inicio + 1) * 1000,
      r.duracionS * 1000,
      r.distanciaM * 100,
      r.kcal ?? r.kilojulios, // calorías (en las sesiones de antes, kJ ≈ kcal)
      s.pulso,
      s.pulsoMax,
      s.cadencia,
      s.potencia,
      s.potenciaMax,
      s.subida,
      0,
      nVueltas,
      0, // activity_end
    ],
  );
  const desfase = -new Date(e.inicio).getTimezoneOffset() * 60;
  w.mensaje(
    5,
    M.actividad,
    [
      [253, 'uint32'],
      [0, 'uint32'],
      [1, 'uint16'],
      [2, 'enum'],
      [3, 'enum'],
      [4, 'enum'],
      [5, 'uint32'],
    ],
    [fin, r.duracionS * 1000, 1, 0, 26, 1, fin + desfase],
  );
  return w.archivo();
}

/** El FIT en base64 (para mandarlo al intermediario de Strava dentro de un JSON). */
export function fitBase64(bytes: Uint8Array) {
  let texto = '';
  for (let i = 0; i < bytes.length; i += 0x8000) texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(texto);
}

/** Nombre de archivo tipo "rodillo-2026-09-25-1830.fit" (hora local). */
export function nombreFit(inicio: number) {
  const d = new Date(inicio);
  const dd = (n: number) => n.toString().padStart(2, '0');
  return `rodillo-${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}-${dd(d.getHours())}${dd(d.getMinutes())}.fit`;
}

/**
 * Descarga el FIT (el formato que leen mejor TrainingPeaks, Garmin Connect o intervals.icu: con
 * una vuelta por bloque del entreno).
 */
export async function descargarFit(e: Entreno) {
  const bytes = generarFit(e, await prepararGeo(e).catch(() => null));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.ant.fit' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreFit(e.inicio);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Abre la hoja de compartir con el FIT (iPad/iPhone: guardarlo en Archivos o mandarlo). */
export async function compartirFit(e: Entreno) {
  const bytes = generarFit(e, await prepararGeo(e).catch(() => null));
  const archivo = new File([bytes], nombreFit(e.inicio), { type: 'application/octet-stream' });
  await navigator.share({ files: [archivo], title: 'Entrenamiento en rodillo' });
}
