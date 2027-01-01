/**
 * Genera un archivo TCX (Garmin Training Center) que Strava, Garmin Connect,
 * TrainingPeaks, etc. aceptan al subir una actividad a mano.
 * El orden de las etiquetas sigue el esquema oficial, que es estricto.
 */
import type { Entreno, Muestra } from './tipos';
import { vueltasSesion } from './fit';

const iso = (ms: number) => new Date(ms).toISOString();
const entero = (n: number) => Math.round(n).toString();

/** Posición GPS virtual y altitud del circuito en el punto s (m desde la salida; meta común a todos). */
export type Geo = (s: number, t?: number) => { lat: number; lon: number; alt: number };

/**
 * Sitio de cada circuito en el mapa (m y grados de giro sobre el del Lago), calculado para que sus
 * cruces caigan lo más cerca posible unos de otros (queda como mucho ~1,8 km, que se une con el
 * enlace de `prepararGeo`). Si se añade un circuito o un cruce, volver a calcularlo.
 */
const SITIO_CIRCUITO: Record<string, { x: number; z: number; giro: number }> = {
  vuelta17: { x: 0, z: 0, giro: 0 },
  ribera: { x: 1607, z: 2198, giro: 18.1 },
  sierra: { x: 511, z: -301, giro: 303.2 },
  costa: { x: -6373, z: 2142, giro: 141.2 },
  velodromo: { x: -935, z: 981, giro: 8.4 },
};

/** Centro del mapa: campos de La Mancha, entre Alcázar de San Juan y Tomelloso (Ciudad Real). */
const LAT0 = 39.278;
const LON0 = -3.068;

/**
 * Mapa virtual para Strava (como hace Zwift con sus mundos): todos los circuitos juntos en una
 * comarca de La Mancha, colocados para que los cruces casi coincidan. Las sesiones suben como
 * «Virtual Ride», que no cuentan en las clasificaciones de los segmentos de carretera. Al cambiar
 * de circuito (cruce o meta), el dibujo no da un salto: el primer tramo del circuito nuevo sale
 * desplazado desde donde se dejó el anterior y se va colocando poco a poco (como un desvío).
 * null si la sesión no guarda su recorrido.
 */
export async function prepararGeo(e: Entreno): Promise<Geo | null> {
  const id = e.resumen.circuito;
  if (!id || !e.muestras.some((m) => m.s !== undefined)) return null;
  const [{ circuitoPorId, longitudDe }, { trazadoDe }, { altitudEnCircuito }] = await Promise.all([
    import('../recorrido/circuitos'),
    import('../recorrido/trazado'),
    import('../recorrido/perfil'),
  ]);
  const paso = 5;
  const mLat = 111320;
  const mLon = 111320 * Math.cos((LAT0 * Math.PI) / 180);
  // El centro del dibujo (todos los circuitos) cae en LAT0/LON0
  const centro = { x: -2200, z: 1300 };
  const trazados = new Map<string, ReturnType<typeof trazadoDe>>();
  const cambios = e.resumen.circuitos?.length ? e.resumen.circuitos : [[0, id] as [number, string]];
  // Cada circuito tiene la meta a una altitud distinta (la Sierra a 300 m, la costa a 6 m). Para
  // que la gráfica de desnivel no dé un salto al cambiar de circuito en meta, todas las metas se
  // ponen a la altitud de la meta del primer circuito; luego cada uno sube y baja lo suyo.
  const metaBase = circuitoPorId(cambios[0][1]).puntos[0][1];

  /** Punto (m, este y sur) y altitud del circuito `cid` en el punto s. */
  const enCircuito = (cid: string, sAbs: number) => {
    const c = circuitoPorId(cid);
    let tr = trazados.get(c.id);
    if (!tr) {
      tr = trazadoDe(c, paso);
      trazados.set(c.id, tr);
    }
    const largo = longitudDe(c);
    const x = (((sAbs % largo) + largo) % largo) / paso;
    const i = Math.floor(x) % tr.n;
    const j = (i + 1) % tr.n;
    const f = x - Math.floor(x);
    const px = tr.x[i] + (tr.x[j] - tr.x[i]) * f - tr.x[0];
    const pz = tr.z[i] + (tr.z[j] - tr.z[i]) * f - tr.z[0];
    const sitio = SITIO_CIRCUITO[c.id] ?? { x: 0, z: 0, giro: 0 };
    const a = (sitio.giro * Math.PI) / 180;
    return {
      x: px * Math.cos(a) - pz * Math.sin(a) + sitio.x - centro.x,
      z: px * Math.sin(a) + pz * Math.cos(a) + sitio.z - centro.z,
      alt: altitudEnCircuito(c, sAbs) - c.puntos[0][1] + metaBase,
    };
  };

  // Enlaces: en cada cambio, lo que separa el punto donde se dejó un circuito del punto donde se
  // entra en el otro; se reparte a lo largo de los primeros metros del nuevo (de 300 m a 3 km).
  const enlaces = cambios.slice(1).flatMap(([desde, cid], k) => {
    const antes = [...e.muestras].reverse().find((m) => m.t < desde && m.s !== undefined);
    const despues = e.muestras.find((m) => m.t >= desde && m.s !== undefined);
    if (!antes || !despues) return [];
    const a = enCircuito(cambios[k][1], antes.s!);
    const b = enCircuito(cid, despues.s!);
    const hueco = Math.hypot(a.x - b.x, a.z - b.z);
    return [{ desde, sEntrada: despues.s!, dx: a.x - b.x, dz: a.z - b.z, dAlt: a.alt - b.alt, largo: Math.min(3000, Math.max(300, hueco * 1.6)) }];
  });

  return (sAbs: number, t?: number) => {
    const ahora = t ?? Infinity;
    let actual = cambios[0][1];
    for (const [desde, c] of cambios) if (ahora >= desde) actual = c;
    const p = enCircuito(actual, sAbs);
    let enlace: (typeof enlaces)[number] | undefined;
    for (const en of enlaces) if (ahora >= en.desde) enlace = en;
    if (enlace) {
      const hecho = (sAbs - enlace.sEntrada) / enlace.largo;
      if (hecho >= 0 && hecho < 1) {
        const queda = 1 - hecho * hecho * (3 - 2 * hecho);
        p.x += enlace.dx * queda;
        p.z += enlace.dz * queda;
        p.alt += enlace.dAlt * queda;
      }
    }
    return { lat: LAT0 - p.z / mLat, lon: LON0 + p.x / mLon, alt: p.alt };
  };
}

/** `geo`: si se pasa, cada punto lleva su posición en el mapa virtual y la altitud del circuito. */
export function generarTcx(e: Entreno, geo: Geo | null = null): string {
  const r = e.resumen;
  const conAltitud = e.muestras.some((m) => m.alt !== 0);

  const punto = (m: Muestra) => {
    let s = `<Trackpoint><Time>${iso(m.t)}</Time>`;
    const g = geo && m.s !== undefined ? geo(m.s, m.t) : null;
    if (g) {
      s += `<Position><LatitudeDegrees>${g.lat.toFixed(7)}</LatitudeDegrees><LongitudeDegrees>${g.lon.toFixed(7)}</LongitudeDegrees></Position>`;
      s += `<AltitudeMeters>${g.alt.toFixed(1)}</AltitudeMeters>`;
    } else if (conAltitud) s += `<AltitudeMeters>${m.alt.toFixed(1)}</AltitudeMeters>`;
    s += `<DistanceMeters>${m.d.toFixed(1)}</DistanceMeters>`;
    if (m.hr) s += `<HeartRateBpm><Value>${entero(m.hr)}</Value></HeartRateBpm>`;
    if (m.c !== undefined) s += `<Cadence>${Math.min(254, Math.round(m.c))}</Cadence>`;
    if (m.v !== undefined || m.p !== undefined) {
      s += '<Extensions><ns3:TPX>';
      if (m.v !== undefined) s += `<ns3:Speed>${(m.v / 3.6).toFixed(3)}</ns3:Speed>`;
      if (m.p !== undefined) s += `<ns3:Watts>${entero(Math.max(0, m.p))}</ns3:Watts>`;
      s += '</ns3:TPX></Extensions>';
    }
    return s + '</Trackpoint>';
  };

  // Una vuelta (Lap) por bloque del entreno, como en el FIT: TrainingPeaks las enseña como intervalos
  const m = e.muestras;
  const tramos = vueltasSesion(e);
  const sinMuestras: [number, number, 'trabajo'][] = [[0, 0, 'trabajo']];
  const vueltas = (tramos.length ? tramos : sinMuestras).map(([a, b, tipo], k, lista) => {
    const trozo = m.slice(a, b);
    const una = lista.length === 1;
    const media = (f: (x: Muestra) => number | undefined, sinCeros = false) => {
      const v = trozo.map(f).filter((x): x is number => x !== undefined && (!sinCeros || x > 0));
      return v.length ? v.reduce((x, y) => x + y, 0) / v.length : undefined;
    };
    const maximo = (f: (x: Muestra) => number | undefined) => {
      const v = trozo.map(f).filter((x): x is number => x !== undefined);
      return v.length ? Math.max(...v) : undefined;
    };
    const segundos = una ? r.duracionS : b - a;
    const metros = una ? r.distanciaM : trozo.length ? trozo[trozo.length - 1].d - (a > 0 ? m[a - 1].d : 0) : 0;
    const vMax = una ? r.velocidadMax : maximo((x) => x.v);
    const pulso = una ? r.pulsoMedio : media((x) => x.hr, true);
    const pulsoMax = una ? r.pulsoMax : maximo((x) => x.hr);
    const cadencia = una ? r.cadenciaMedia : media((x) => x.c, true);
    const vatios = una ? r.potenciaMedia : media((x) => x.p);
    const kJ = trozo.reduce((s, x) => s + (x.p ?? 0), 0) / 1000;
    // En ciclismo, kJ de trabajo ≈ kcal gastadas (la eficiencia del cuerpo compensa la conversión)
    const total = r.kcal ?? r.kilojulios;
    const calorias = una ? total : r.kilojulios > 0 ? (total * kJ) / r.kilojulios : kJ;
    let v = `<TotalTimeSeconds>${segundos}</TotalTimeSeconds>`;
    v += `<DistanceMeters>${metros.toFixed(1)}</DistanceMeters>`;
    if (vMax !== undefined) v += `<MaximumSpeed>${(vMax / 3.6).toFixed(3)}</MaximumSpeed>`;
    v += `<Calories>${entero(calorias)}</Calories>`;
    if (pulso) v += `<AverageHeartRateBpm><Value>${entero(pulso)}</Value></AverageHeartRateBpm>`;
    if (pulsoMax) v += `<MaximumHeartRateBpm><Value>${entero(pulsoMax)}</Value></MaximumHeartRateBpm>`;
    v += `<Intensity>${tipo === 'trabajo' ? 'Active' : 'Resting'}</Intensity>`;
    if (cadencia) v += `<Cadence>${Math.min(254, Math.round(cadencia))}</Cadence>`;
    v += '<TriggerMethod>Manual</TriggerMethod>';
    const empieza = una || k === 0 ? e.inicio : trozo[0].t;
    return `<Lap StartTime="${iso(empieza)}">${v}
<Track>
${trozo.map(punto).join('\n')}
</Track>
${vatios !== undefined ? `<Extensions><ns3:LX><ns3:AvgWatts>${entero(vatios)}</ns3:AvgWatts></ns3:LX></Extensions>` : ''}
</Lap>`;
  });

  const notas = `Entrenamiento en ${r.deporte === 'correr' ? 'cinta' : 'rodillo'}${r.potenciaEstimada ? ' (potencia estimada)' : ''} · RideCrew`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<Activities>
<Activity Sport="${r.deporte === 'correr' ? 'Running' : 'Biking'}">
<Id>${iso(e.inicio)}</Id>
${vueltas.join('\n')}
<Notes>${notas}</Notes>
<Creator xsi:type="Device_t"><Name>RideCrew with barometer</Name><UnitId>0</UnitId><ProductID>0</ProductID><Version><VersionMajor>1</VersionMajor><VersionMinor>0</VersionMinor></Version></Creator>
</Activity>
</Activities>
</TrainingCenterDatabase>
`;
}

/** Nombre de archivo tipo "rodillo-2026-09-25-1830.tcx" (hora local). */
export function nombreArchivo(inicio: number) {
  const d = new Date(inicio);
  const dd = (n: number) => n.toString().padStart(2, '0');
  return `rodillo-${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}-${dd(d.getHours())}${dd(d.getMinutes())}.tcx`;
}

/** Descarga el TCX. Si el navegador no puede descargar (algunas apps de iOS), ofrece compartirlo. */
export async function descargarTcx(e: Entreno) {
  const nombre = nombreArchivo(e.inicio);
  const blob = new Blob([generarTcx(e, await prepararGeo(e).catch(() => null))], { type: 'application/vnd.garmin.tcx+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** true si el navegador permite compartir archivos (hoja de compartir de iOS/Android). */
export function puedeCompartir() {
  try {
    const prueba = new File(['x'], 'a.tcx', { type: 'application/xml' });
    return typeof navigator.canShare === 'function' && navigator.canShare({ files: [prueba] });
  } catch {
    return false;
  }
}

/** Abre la hoja de compartir con el TCX (útil en iPad/iPhone para guardarlo en Archivos o enviarlo). */
export async function compartirTcx(e: Entreno) {
  const archivo = new File([generarTcx(e, await prepararGeo(e).catch(() => null))], nombreArchivo(e.inicio), {
    type: 'application/xml',
  });
  await navigator.share({ files: [archivo], title: 'Entrenamiento en rodillo' });
}
