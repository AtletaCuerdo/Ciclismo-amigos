/**
 * Análisis de la frecuencia cardiaca de una sesión: compara lo comparable.
 *
 * - Entrenos guiados: se juntan los bloques principales iguales (mismos vatios objetivo y misma
 *   duración, como las series de un sweet spot) y se mira cómo cambia, serie a serie, el pulso
 *   «estable» (la segunda mitad de cada serie, cuando ya ha subido) y lo que baja en el minuto
 *   siguiente. Con una regresión lineal se ve si la subida (deriva) es estadísticamente
 *   significativa (prueba t de la pendiente, p < 0,05).
 * - Rodando libre (sin series iguales): desacople aeróbico (Pa:Hr): vatios por pulsación de la
 *   primera mitad frente a la segunda.
 *
 * Con todo eso se da un veredicto y recomendaciones para los días siguientes.
 */
import { segundosEnMarcha } from './resumen';
import type { EntrenoGuardado, Muestra } from './tipos';

export interface Serie {
  n: number;
  /** Inicio (s en marcha) y duración. */
  inicioS: number;
  duracionS: number;
  objetivoW: number;
  vatios: number;
  /** Pulso medio de la segunda mitad (ya estabilizado). */
  pulsoEstable: number;
  /** Pulso de los últimos 15 s. */
  pulsoFinal: number;
  /** Lo que baja el pulso en los 60 s siguientes (undefined si no hay datos). */
  recupera?: number;
  /** Vatios por pulsación (eficiencia). */
  ef: number;
}

export interface Tendencia {
  /** Cambio por serie (ppm) y de la primera a la última según la recta. */
  porSerie: number;
  total: number;
  /** % sobre el valor de la primera (según la recta). */
  pct: number;
  significativa: boolean;
}

export type Estado = 'muy-bien' | 'bien' | 'atencion' | 'fatiga';

export interface GrupoFc {
  /** Series comparables entre sí (mismos vatios y misma duración). */
  series: Serie[];
  descripcion: string;
  deriva: Tendencia;
  /** Desacople aeróbico entre la primera y la segunda mitad de las series (3 o más). */
  desacople?: number;
  /** Desacople dentro de cada serie (media; solo series de 8′ o más). */
  dentro?: number;
  /** Comparación con la última vez que hiciste lo mismo (eficiencia, %). */
  frenteAnterior?: { pct: number; fecha: number };
  estado: Estado;
  explicacion: string[];
  clave: string;
  ef: number;
}

export interface AnalisisFc {
  tipo: 'series' | 'libre';
  /** Cada grupo de series iguales, en el orden en que se hicieron (tipo «series»). */
  grupos: GrupoFc[];
  recuperacion?: Tendencia;
  /** Desacople aeróbico (%) rodando libre. */
  desacople?: number;
  estado: Estado;
  titulo: string;
  explicacion: string[];
  recomendaciones: string[];
  /** Lo que se guarda en el resumen para comparar con próximas sesiones (el grupo principal y los demás). */
  huella?: { clave: string; ef: number; otras?: { clave: string; ef: number }[] };
}

/** t de Student crítico (dos colas, 95 %) para 1…30 grados de libertad; más allá, ~1,96. */
const T95 = [
  12.71, 4.3, 3.18, 2.78, 2.57, 2.45, 2.36, 2.31, 2.26, 2.23, 2.2, 2.18, 2.16, 2.14, 2.13, 2.12, 2.11, 2.1, 2.09, 2.09,
  2.08, 2.07, 2.07, 2.06, 2.06, 2.06, 2.05, 2.05, 2.05, 2.04,
];
const tCritico = (gl: number) => (gl <= 0 ? Infinity : gl <= 30 ? T95[gl - 1] : 1.96 + 2.4 / gl);

/** Recta de regresión de `ys` frente al número de serie, con la prueba t de su pendiente. */
function tendencia(ys: number[]): Tendencia | undefined {
  const n = ys.length;
  if (n < 2) return undefined;
  const xs = ys.map((_, i) => i);
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const b = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx;
  const a0 = my - b * mx;
  let significativa = false;
  if (n >= 3) {
    const sse = ys.reduce((a, y, i) => a + (y - (a0 + b * i)) ** 2, 0);
    const se = Math.sqrt(sse / (n - 2) / sxx);
    significativa = se === 0 ? b !== 0 : Math.abs(b / se) > tCritico(n - 2);
  }
  const total = b * (n - 1);
  return { porSerie: b, total, pct: a0 ? (total / a0) * 100 : 0, significativa };
}

const media = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);

const fecha = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
const num = (x: number, d = 0) => x.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d });

/** Muestras de un tramo de tiempo en marcha [desde, hasta). */
function entre(muestras: Muestra[], enMarcha: number[], desde: number, hasta: number) {
  const r: Muestra[] = [];
  for (let i = 0; i < muestras.length; i++) if (enMarcha[i] > desde && enMarcha[i] <= hasta) r.push(muestras[i]);
  return r;
}

const GRAVEDAD: Record<Estado, number> = { 'muy-bien': 0, bien: 1, atencion: 2, fatiga: 3 };
const peor = (a: Estado, b: Estado) => (GRAVEDAD[b] > GRAVEDAD[a] ? b : a);

const durTexto = (dur: number) => (dur >= 60 ? `${num(dur / 60, dur % 60 ? 1 : 0)}′` : `${dur}″`);

export function analizarFc(
  muestras: Muestra[],
  bloques: [number, number, number][] | undefined,
  anteriores: EntrenoGuardado[],
): AnalisisFc | null {
  const conPulso = muestras.filter((m) => m.hr).length;
  if (conPulso < 600 || conPulso < muestras.length * 0.7) return null;
  const enMarcha = segundosEnMarcha(muestras);

  /** Datos de pulso y vatios de una serie (undefined si faltan datos). */
  const medir = (inicioS: number, duracionS: number, objetivoW: number): Serie | undefined => {
    const dentro = entre(muestras, enMarcha, inicioS, inicioS + duracionS);
    const segunda = dentro.slice(Math.floor(dentro.length / 2));
    const pulsos = segunda.flatMap((m) => (m.hr ? [m.hr] : []));
    if (pulsos.length < Math.min(20, duracionS / 4) || dentro.length < duracionS * 0.7) return undefined;
    const finales = dentro.slice(-15).flatMap((m) => (m.hr ? [m.hr] : []));
    const despues = entre(muestras, enMarcha, inicioS + duracionS + 50, inicioS + duracionS + 65).flatMap((m) =>
      m.hr ? [m.hr] : [],
    );
    const vatios = media(segunda.flatMap((m) => (m.p !== undefined ? [m.p] : [])));
    // La recuperación solo cuenta si después viene algo suave (no otra serie)
    const wDespues = media(
      entre(muestras, enMarcha, inicioS + duracionS, inicioS + duracionS + 60).flatMap((m) => (m.p !== undefined ? [m.p] : [])),
    );
    const descansa = wDespues < vatios * 0.8;
    const pulsoEstable = media(pulsos);
    const pulsoFinal = media(finales);
    return {
      n: 0,
      inicioS,
      duracionS,
      objetivoW,
      vatios,
      pulsoEstable,
      pulsoFinal,
      recupera: descansa && despues.length >= 5 ? pulsoFinal - media(despues) : undefined,
      ef: vatios / pulsoEstable,
    };
  };

  /** Desacople dentro de una serie larga: vatios por pulsación al principio frente al final (sin el primer cuarto, cuando el pulso aún sube). */
  const desacopleDentro = (s: Serie) => {
    const dentro = entre(muestras, enMarcha, s.inicioS + s.duracionS / 4, s.inicioS + s.duracionS).filter(
      (m) => m.hr && m.p !== undefined,
    );
    if (dentro.length < 120) return undefined;
    const mitad = Math.floor(dentro.length / 2);
    const ef = (xs: Muestra[]) => media(xs.map((m) => m.p!)) / media(xs.map((m) => m.hr!));
    const e1 = ef(dentro.slice(0, mitad));
    return ((e1 - ef(dentro.slice(mitad))) / e1) * 100;
  };

  const iguales = (a: Serie, b: Serie) =>
    Math.abs(a.objetivoW - b.objetivoW) <= a.objetivoW * 0.04 && Math.abs(a.duracionS - b.duracionS) <= a.duracionS * 0.15;
  const agrupar = (xs: Serie[]) => {
    const grupos: Serie[][] = [];
    for (const s of xs) {
      const g = grupos.find((gr) => iguales(gr[0], s));
      if (g) g.push(s);
      else grupos.push([s]);
    }
    return grupos;
  };

  // ---- Piezas: los bloques principales tal como se grabaron ----
  const validos = (bloques ?? []).filter(([, d, w]) => w && d >= 45).sort((a, b) => a[0] - b[0]);
  const piezas: Serie[] = [];
  for (const [inicioS, duracionS, objetivoW] of validos) {
    const s = medir(inicioS, duracionS, objetivoW);
    if (s) piezas.push(s);
  }

  // ---- Series compuestas: piezas pegadas con vatios distintos (over-unders, «A B A B…»), como una sola serie ----
  const tramos: [number, number, number][][] = [];
  for (const b of validos) {
    const ultimo = tramos[tramos.length - 1];
    const fin = ultimo ? ultimo[ultimo.length - 1][0] + ultimo[ultimo.length - 1][1] : -Infinity;
    if (ultimo && b[0] - fin <= 5) ultimo.push(b);
    else tramos.push([b]);
  }
  const compuestas: { serie: Serie; inicio: number; fin: number }[] = [];
  for (const t of tramos) {
    if (t.length < 2) continue;
    const ws = t.map((b) => b[2]);
    if (Math.max(...ws) - Math.min(...ws) <= Math.min(...ws) * 0.04) continue; // todas iguales: series sueltas
    const inicio = t[0][0];
    const fin = t[t.length - 1][0] + t[t.length - 1][1];
    const objetivo = t.reduce((a, b) => a + b[1] * b[2], 0) / (fin - inicio);
    const s = medir(inicio, fin - inicio, objetivo);
    if (s) compuestas.push({ serie: s, inicio, fin });
  }
  const gruposCompuestos = agrupar(compuestas.map((c) => c.serie)).filter((g) => g.length >= 2);
  const usadas = gruposCompuestos.flat();
  const tapadas = compuestas.filter((c) => usadas.includes(c.serie));
  const sueltas = piezas.filter((p) => !tapadas.some((c) => p.inicioS >= c.inicio && p.inicioS < c.fin));

  // Todos los grupos de 2 o más series iguales, en el orden en que se hicieron
  const grupos = [...gruposCompuestos, ...agrupar(sueltas).filter((g) => g.length >= 2)].sort(
    (a, b) => a[0].inicioS - b[0].inicioS,
  );

  if (grupos.length) {
    const analizados = grupos.map((g) => analizarGrupo(g, anteriores, desacopleDentro));
    // Recuperación: tras cualquier bloque principal que va seguido de un descanso, en orden
    const recs = [...usadas, ...sueltas]
      .filter((s) => s.recupera !== undefined)
      .sort((a, b) => a.inicioS - b.inicioS)
      .map((s) => s.recupera!);
    const recuperacion = recs.length >= 3 ? tendencia(recs) : undefined;
    const recuperaPeor = !!recuperacion?.significativa && recuperacion.total < 0;
    let estado = analizados.map((g) => g.estado).reduce(peor);
    if (recuperaPeor) estado = estado === 'muy-bien' ? 'bien' : estado === 'bien' ? 'atencion' : estado;

    const explicacion: string[] = [];
    if (recuperacion) {
      const r0 = media(recs.slice(0, 2));
      explicacion.push(
        `En el minuto de descanso después de cada bloque, el pulso bajaba ${num(r0)} ppm al principio y ${
          recuperacion.significativa
            ? recuperacion.total < 0
              ? `cada vez menos (${num(Math.abs(recuperacion.total))} ppm menos al final): recuperas más despacio a medida que avanza la sesión.`
              : `cada vez más: recuperas mejor según avanzas.`
            : 'algo parecido en las últimas: recuperas igual de bien.'
        }`,
      );
    }
    if (analizados.length > 1)
      explicacion.push('Cada grupo de series se compara solo consigo mismo: las series de distinta duración o vatios no se mezclan.');

    // Recomendaciones (según el peor grupo)
    const recomendaciones: string[] = [];
    let titulo: string;
    if (estado === 'fatiga') {
      titulo = 'Se nota fatiga: el pulso se fue disparando';
      recomendaciones.push(
        'Mañana, día suave (zona 1-2, 45-60′) o descanso.',
        'Prioriza dormir bien esta noche y las dos siguientes, y repón líquidos y sales: la deshidratación y el calor también suben el pulso.',
        'Pon el ventilador más fuerte o más cerca: en el rodillo el calor es la causa nº 1 de la deriva.',
        'Si en la próxima sesión parecida vuelve a pasar, baja la intensidad un 3-5 % (botón «−») o elige un entreno algo menos exigente.',
      );
    } else if (estado === 'atencion') {
      titulo = 'Bien, aunque con algo de cansancio al final';
      recomendaciones.push(
        'Hidrátate bien y cena con hidratos para recargar.',
        'Mañana mejor una sesión suave o de resistencia; deja las series para pasado mañana.',
        'Vigila el ventilador y bebe durante las series: con ese calor el pulso sube aunque estés bien.',
      );
      if (recuperaPeor) recomendaciones.push('Los descansos se te quedaron cortos al final: si te pasa a menudo, alárgalos un poco.');
    } else if (estado === 'muy-bien') {
      titulo = '¡Muy estable! Has asimilado muy bien la sesión';
      recomendaciones.push(
        'Tu pulso apenas se movió con los mismos vatios: señal de buena forma y buena recuperación.',
        'La próxima vez puedes subir la intensidad un 2-3 % o añadir una serie más.',
      );
      if (analizados.some((g) => g.frenteAnterior && g.frenteAnterior.pct >= 3))
        recomendaciones.push('Llevas una buena progresión: quizá sea buen momento para repetir el test de FTP.');
    } else {
      titulo = 'Sesión bien llevada';
      recomendaciones.push(
        'La deriva es la normal de una sesión así: buen trabajo.',
        'Mantén esta intensidad unas semanas más antes de subirla.',
      );
    }

    // Grupo principal (más tiempo de trabajo) para la huella; los demás, también, para comparar la próxima vez
    const total = (g: GrupoFc) => g.series.length * g.series[0].duracionS;
    const [principal, ...otros] = [...analizados].sort((a, b) => total(b) - total(a) || b.series.length - a.series.length);
    return {
      tipo: 'series',
      grupos: analizados,
      recuperacion,
      estado,
      titulo,
      explicacion,
      recomendaciones,
      huella: {
        clave: principal.clave,
        ef: principal.ef,
        ...(otros.length ? { otras: otros.map((g) => ({ clave: g.clave, ef: g.ef })) } : {}),
      },
    };
  }

  const explicacion: string[] = [];
  const recomendaciones: string[] = [];
  let estado: Estado = 'bien';
  let titulo = '';

  // ---- Rodando libre: desacople aeróbico entre la primera y la segunda mitad ----
  const conTodo = muestras.filter((m) => m.hr && m.p !== undefined && m.p > 30);
  if (conTodo.length < 1200) return null; // menos de 20 minutos pedaleando con pulso: poco para comparar
  const mitad = Math.floor(conTodo.length / 2);
  const ef = (xs: Muestra[]) => media(xs.map((m) => m.p!)) / media(xs.map((m) => m.hr!));
  const ef1 = ef(conTodo.slice(0, mitad));
  const ef2 = ef(conTodo.slice(mitad));
  const desacople = ((ef1 - ef2) / ef1) * 100;
  estado = desacople < 3 ? 'muy-bien' : desacople < 5 ? 'bien' : desacople < 8 ? 'atencion' : 'fatiga';
  explicacion.push(
    'Sin dos o más series iguales que comparar, miramos el desacople aeróbico: cuántos vatios das por cada pulsación en la primera mitad frente a la segunda.',
    `Tu desacople ha sido del ${num(desacople, 1)} % (por debajo del 5 % se considera muy buena base aeróbica).`,
  );
  titulo =
    estado === 'muy-bien'
      ? 'Muy buena base aeróbica: pulso y vatios acoplados'
      : estado === 'bien'
        ? 'Buen rodaje: desacople normal'
        : estado === 'atencion'
          ? 'El pulso subió en la segunda mitad'
          : 'Mucho desacople: cansancio o calor';
  if (estado === 'muy-bien' || estado === 'bien') {
    recomendaciones.push('Sigue así: los rodajes largos y constantes son los que más base construyen.');
  } else {
    recomendaciones.push(
      'Bebe más durante la sesión y pon más ventilador.',
      'Si no era por calor, puede ser cansancio: mañana, sesión suave y a dormir pronto.',
    );
  }
  return { tipo: 'libre', grupos: [], desacople, estado, titulo, explicacion, recomendaciones };
}

/** Analiza un grupo de series iguales: deriva del pulso, desacople y comparación con la última vez. */
function analizarGrupo(
  grupo: Serie[],
  anteriores: EntrenoGuardado[],
  desacopleDentro: (s: Serie) => number | undefined,
): GrupoFc {
  grupo.forEach((s, i) => (s.n = i + 1));
  const n = grupo.length;
  const dur = grupo[0].duracionS;
  const objetivo = Math.round(grupo.reduce((a, s) => a + s.objetivoW, 0) / n);
  const descripcion = `${n} series de ${durTexto(dur)} a ${objetivo} W`;
  const deriva = tendencia(grupo.map((s) => s.pulsoEstable))!;
  const explicacion: string[] = [];

  // Desacople dentro de cada serie (solo en las largas, de 8′ o más)
  const dentros = dur >= 480 ? grupo.map(desacopleDentro).filter((x): x is number => x !== undefined) : [];
  const dentro = dentros.length ? media(dentros) : undefined;

  const cambio = `Con los mismos vatios, tu pulso ${
    Math.abs(deriva.total) < 1
      ? `se mantuvo prácticamente igual de la primera a la ${n === 2 ? 'segunda' : 'última'}`
      : `${deriva.total > 0 ? 'subió' : 'bajó'} ${num(Math.abs(deriva.total))} ppm de la primera a la ${n === 2 ? 'segunda' : 'última'} (${deriva.pct > 0 ? '+' : '−'}${num(Math.abs(deriva.pct), 1)} %)`
  }.`;
  explicacion.push(`Hemos comparado tus ${descripcion}. ${cambio}`);

  let estado: Estado;
  let desacople: number | undefined;
  if (n >= 3) {
    explicacion.push(
      deriva.significativa
        ? `Esa ${deriva.total > 0 ? 'subida' : 'bajada'} es estadísticamente significativa (prueba t, p < 0,05): no es casualidad, es una tendencia clara.`
        : 'La diferencia no es estadísticamente significativa: entra dentro de lo normal de una serie a otra.',
    );
    const sube = deriva.significativa && deriva.pct > 0;
    estado = sube && deriva.pct >= 5 ? 'fatiga' : sube && deriva.pct >= 2.5 ? 'atencion' : deriva.pct < 1.5 ? 'muy-bien' : 'bien';
    const mitad = Math.floor(n / 2);
    const ef1 = media(grupo.slice(0, mitad).map((s) => s.ef));
    const ef2 = media(grupo.slice(n - mitad).map((s) => s.ef));
    desacople = ((ef1 - ef2) / ef1) * 100;
    explicacion.push(
      `Desacople aeróbico (vatios por pulsación, primeras series frente a las últimas): ${num(desacople, 1)} %${
        desacople < 3 ? ' (muy bueno)' : desacople < 5 ? ' (normal)' : ' (alto)'
      }.`,
    );
  } else {
    // Con 2 series no hay prueba estadística posible: se valora por la diferencia
    explicacion.push(
      'Con 2 series no se puede hacer la prueba estadística (hacen falta 3 o más), así que lo valoramos por la diferencia: hasta un 3 % de subida es lo normal entre dos bloques iguales.',
    );
    estado = deriva.pct >= 6 ? 'fatiga' : deriva.pct >= 3 ? 'atencion' : deriva.pct < 1.5 ? 'muy-bien' : 'bien';
  }
  if (dentro !== undefined) {
    explicacion.push(
      `Dentro de cada serie (sin su primer cuarto, mientras el pulso aún sube), tus vatios por pulsación ${dentro >= 0 ? 'bajaron' : 'subieron'} de media un ${num(Math.abs(dentro), 1)} % del principio al final${
        dentro < 3 ? ': muy buen acople, aguantas el ritmo sin que el pulso se dispare' : dentro < 5 ? ': normal' : ': el pulso se fue subiendo dentro de cada bloque'
      }.`,
    );
    if (dentro >= 8) estado = peor(estado, 'atencion');
    else if (dentro >= 5 && estado === 'muy-bien') estado = 'bien';
  }

  // Frente a la última vez que hiciste lo mismo
  const clave = `${Math.round(objetivo / 5) * 5}x${Math.round(dur / 30) * 30}`;
  const ef = media(grupo.map((s) => s.ef));
  let previa: { ef: number; fecha: number } | undefined;
  for (const g of anteriores) {
    const fc = g.resumen.fc;
    if (!fc) continue;
    const igual = fc.clave === clave ? fc : fc.otras?.find((o) => o.clave === clave);
    if (igual && (!previa || g.inicio > previa.fecha)) previa = { ef: igual.ef, fecha: g.inicio };
  }
  const frenteAnterior = previa ? { pct: ((ef - previa.ef) / previa.ef) * 100, fecha: previa.fecha } : undefined;
  if (frenteAnterior) {
    const p = frenteAnterior.pct;
    explicacion.push(
      Math.abs(p) < 2
        ? `Frente a la última vez (${fecha.format(frenteAnterior.fecha)}), tu pulso para los mismos vatios está igual.`
        : p > 0
          ? `Frente a la última vez (${fecha.format(frenteAnterior.fecha)}), haces los mismos vatios con ${num(p, 1)} % menos de pulso: estás mejorando. 💪`
          : `Frente a la última vez (${fecha.format(frenteAnterior.fecha)}), necesitas un ${num(Math.abs(p), 1)} % más de pulso para los mismos vatios.`,
    );
  }
  return { series: grupo, descripcion, deriva, desacople, dentro, frenteAnterior, estado, explicacion, clave, ef };
}
